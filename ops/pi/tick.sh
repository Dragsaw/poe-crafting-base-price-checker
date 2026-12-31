#!/usr/bin/env bash
# Publish tick of the sync host (AD-3): refresh rates, commit the files of the active profile, rebase,
# reinstall dependencies when the lockfile moved, and push. poe-sync-tick.service stops poe-sync
# around it. Usage: tick.sh <repo-dir>, or set POE_REPO_DIR. Runbook: ops/pi/README.md.
set -Eeuo pipefail

readonly RATES=data/currencies.json
# One line for each profile: a test compares these lists with the path map of packages/sync.
readonly CRAFTING_BASES_OUTPUTS=(data/dataset.json data/sync-progress.json data/sync-report.json)
readonly RARE_JEWELS_OUTPUTS=(data/rare-jewels/dataset.json data/rare-jewels/sync-progress.json data/rare-jewels/sync-report.json)
readonly REMOTE=origin
readonly BRANCH=master
readonly SUBJECT='chore(data): sync dataset'

log() { printf 'tick: %s\n' "$*"; }
warn() { printf 'tick: WARNING: %s\n' "$*" >&2; }
die() {
  local code=$1
  shift
  printf 'tick: ERROR: %s\n' "$*" >&2
  exit "$code"
}
on_error() {
  local rc=$?
  printf 'tick: ERROR: line %s exited %s: %s\n' "$1" "$rc" "$BASH_COMMAND" >&2
}
trap 'on_error "$LINENO"' ERR

# The parser behind `node --env-file`, so the tick and poe-sync.service read the same value.
# JSON keeps a final newline that $(...) would drop.
read_profile_json() {
  node -e '
    const { readFileSync } = require("node:fs");
    const value = require("node:util").parseEnv(readFileSync(".env", "utf8")).POE_SYNC_PROFILE ?? "";
    console.log(JSON.stringify(value.trim() === "" ? "" : value));
  '
}

# A refusal never prints the value: a secret can be pasted on the wrong line of .env.
select_owned() {
  local profile='""'
  if [[ -e .env ]]; then
    profile=$(read_profile_json) || die 2 'node could not read POE_SYNC_PROFILE from .env'
  fi
  case $profile in
    '""' | '"crafting-bases"') readonly OWNED=("${CRAFTING_BASES_OUTPUTS[@]}" "$RATES") ;;
    '"rare-jewels"') readonly OWNED=("${RARE_JEWELS_OUTPUTS[@]}" "$RATES") ;;
    *) die 2 'POE_SYNC_PROFILE in .env has an unknown value. The allowed values are crafting-bases and rare-jewels. Use no spaces around the value.' ;;
  esac
}

git_path() { git rev-parse --git-path "$1"; }

is_rebase_in_progress() {
  [[ -d $(git_path rebase-merge) || -d $(git_path rebase-apply) ]]
}

is_owned() {
  local candidate=$1 owned
  for owned in "${OWNED[@]}"; do
    [[ $candidate == "$owned" ]] && return 0
  done
  return 1
}

refuse_other_branch() {
  local dir name current
  for dir in rebase-merge rebase-apply; do
    name=$(git_path "$dir/head-name")
    # A power cut can leave the state directory without this file, or with an empty one.
    [[ -s $name ]] || continue
    [[ $(<"$name") == "refs/heads/$BRANCH" ]] || die 2 "a rebase of another branch than $BRANCH is in progress"
  done
  [[ ! -e $(git_path rebase-apply/applying) ]] || die 2 'a git am is in progress'
  current=$(git symbolic-ref --quiet HEAD) || return 0
  [[ $current == "refs/heads/$BRANCH" ]] || die 2 "a rebase is in progress on $current, expected $BRANCH"
}

# Prints json, broken or absent. Any other end means that node could not answer.
json_state() {
  node -e '
    const { existsSync, readFileSync } = require("node:fs");
    const file = process.argv[1];
    const parses = (text) => { try { JSON.parse(text); return true; } catch { return false; } };
    console.log(!existsSync(file) ? "absent" : parses(readFileSync(file, "utf8")) ? "json" : "broken");
  ' "$1"
}

# A blob in the object database is no new data. The index cannot tell: an interrupted checkout
# writes the files first. An empty file is never "in git", because a cut write of a pause leaves one.
# Compares the content, because a power cut can leave an object that exists and is damaged.
is_in_git() {
  local blob
  [[ -s $1 ]] || return 1
  blob=$(git hash-object -- "$1") || return 1
  git cat-file blob "$blob" 2>/dev/null | cmp -s -- - "$1"
}

# The progress must match the dataset that sync wrote with it. With the progress of the branch, sync
# would skip entries that this dataset does not have.
belongs_to_fresh_dataset() {
  local dataset
  dataset=$(dirname -- "$1")/dataset.json
  [[ $1 != "$dataset" ]] && ! is_in_git "$dataset" && [[ $(json_state "$dataset") == json && $(json_state "$1") == json ]]
}

# Through a temp file, so that a stop leaves no half file. Not mktemp: its mode is 600.
write_branch_version() {
  local file=$1 tmp listed
  # A corrupt blob must fail below, and not look like a file that the branch does not have.
  listed=$(git ls-tree --name-only "refs/heads/$BRANCH" -- "$file")
  if [[ -z $listed ]]; then
    rm -f -- "$file"
    return 0
  fi
  tmp=$(git_path poe-tick-restore.tmp)
  git cat-file blob "refs/heads/$BRANCH:$file" >"$tmp"
  mkdir -p -- "$(dirname -- "$file")"
  sync
  mv -f -- "$tmp" "$file"
}

# Ends the rebase and keeps each sync file that git does not have. `git rebase --abort`
# would drop it. A stop after any line leaves a state in which the next tick can do all of it again.
leave_rebase() {
  local file state tip at copy edits bad_progress='' has_fresh=0
  local -a outputs=("${CRAFTING_BASES_OUTPUTS[@]}" "${RARE_JEWELS_OUTPUTS[@]}") replaced=() broken=() others=(.)
  refuse_other_branch
  tip=$(git rev-parse --verify --quiet "refs/heads/$BRANCH") || die 2 "git cannot read the branch $BRANCH"
  at=$(git rev-parse --verify --quiet HEAD) || at='an unreadable commit'

  for file in "${outputs[@]}"; do
    others+=(":(exclude)$file")
    if is_in_git "$file"; then
      belongs_to_fresh_dataset "$file" || replaced+=("$file")
      continue
    fi
    state=$(json_state "$file") || die 2 "node could not read $file"
    case $state in
      json) has_fresh=1 ;;
      absent) replaced+=("$file") ;;
      broken)
        replaced+=("$file")
        broken+=("$file")
        if [[ $file == */sync-progress.json && -z $(git ls-files --unmerged -- "$file") ]]; then
          bad_progress+="${bad_progress:+ and }$file"
        fi
        ;;
      *) die 2 "node gave no answer for $file" ;;
    esac
  done
  if [[ -n $bad_progress ]] && ((has_fresh)); then
    die 2 "$bad_progress is unreadable and can hold a trade pause. No sync file was changed. Do 'Unreadable progress file in a half-done rebase' in ops/pi/README.md."
  fi

  log "ending a half-done rebase; $BRANCH is at $tip, HEAD is at $at"
  for file in ${broken[@]+"${broken[@]}"}; do
    if [[ ! -s $file ]]; then
      warn "$file is empty; restoring the version of $BRANCH"
      continue
    fi
    copy=$(mktemp "$(git_path "poe-tick-unreadable-$(basename -- "$file")").XXXXXX")
    # A copy and not a move: sync starts from nothing when a file is absent.
    cp -- "$file" "$copy"
    sync
    warn "$file is unreadable; copied it to $copy and restoring the version of $BRANCH"
  done
  for file in ${replaced[@]+"${replaced[@]}"}; do
    write_branch_version "$file"
  done
  # The restore refuses an unmerged path, also an excluded one. Not before the files above are in
  # place: a next tick needs the unmerged entry to know a file that git wrote.
  git reset --quiet "refs/heads/$BRANCH" -- "${outputs[@]}"
  # An edit by hand is drift, but the restore would drop it before the drift guard sees it.
  if ! git diff --quiet -- "${others[@]}" ":(exclude)$RATES"; then
    edits=$(mktemp "$(git_path poe-tick-edits).XXXXXX")
    git diff --binary -- "${others[@]}" ":(exclude)$RATES" >"$edits"
    sync
    warn "restoring edited files to the version of $BRANCH; their diff is in $edits"
  fi
  git restore --source="refs/heads/$BRANCH" --staged --worktree -- "${others[@]}"
  git symbolic-ref HEAD "refs/heads/$BRANCH"
  git reset --quiet
  sync
  # Last, because it removes the state that makes a next tick repeat the steps.
  git rebase --quit
}

clear_leftovers() {
  local name lock
  for name in index.lock HEAD.lock; do
    lock=$(git_path "$name")
    [[ -e $lock ]] || continue
    if command -v pgrep >/dev/null && pgrep -u "$(id -u)" -x git >/dev/null; then
      die 2 "a git process is running, so $lock is not stale"
    fi
    log "removing the stale $lock"
    rm -f -- "$lock"
  done
  if is_rebase_in_progress; then
    leave_rebase
  fi
  # The refresh renames its temp file into place, so a power cut can leave it behind.
  if [[ -e $RATES.tmp ]]; then
    log "removing the stale $RATES.tmp"
    rm -f -- "$RATES.tmp"
  fi
}

check_branch() {
  local current
  current=$(git symbolic-ref --quiet --short HEAD) || die 2 'HEAD is detached'
  [[ $current == "$BRANCH" ]] || die 2 "on branch $current, expected $BRANCH"
}

# Nobody curates on the sync host, so any other dirty or untracked path is drift.
check_drift() {
  local listing line path drift=0
  listing=$(git status --porcelain=v1 -z --untracked-files=all --no-renames | tr '\0' '\n')
  while IFS= read -r line; do
    [[ -n $line ]] || continue
    path=${line:3}
    if ! is_owned "$path"; then
      printf 'tick: ERROR: dirty path outside the tick-owned list: %s\n' "$path" >&2
      drift=1
    fi
  done <<<"$listing"
  ((drift == 0)) || die 3 'drift guard: clean the paths above by hand; nothing was committed'
}

# A failed refresh keeps the committed rates, so the sync data still publishes.
refresh_currencies() {
  if pnpm currencies:refresh; then
    return 0
  fi
  warn "pnpm currencies:refresh failed; restoring $RATES from HEAD"
  git checkout HEAD -- "$RATES"
}

commit_owned() {
  local owned
  for owned in "${OWNED[@]}"; do
    # git add fails on a path that neither exists nor is tracked.
    if [[ -e $owned || -n $(git ls-files -- "$owned") ]]; then
      git add -- "$owned"
    fi
  done
  if git diff --cached --quiet; then
    log 'no change in the tick-owned files, so no commit'
  else
    git commit --quiet -m "$SUBJECT"
    log "committed $(git rev-parse --short HEAD)"
  fi
}

pull_rebase() {
  if ! git pull --rebase --no-autostash "$REMOTE" "$BRANCH"; then
    if is_rebase_in_progress; then
      git rebase --abort
    fi
    die 4 'git pull --rebase failed; the local commit stays for the next tick'
  fi
}

push() {
  git push --no-verify "$REMOTE" "$BRANCH" || die 5 'git push failed; the local commit stays for the next tick'
}

# The stamp holds the lockfile blob that was last installed, so a failed install retries next tick.
# A missing stamp means the runbook's install of the current checkout.
seed_install_stamp() {
  local stamp
  stamp=$(git_path poe-tick-installed-lockfile)
  [[ -f $stamp ]] || git rev-parse HEAD:pnpm-lock.yaml >"$stamp"
}

install_if_lockfile_changed() {
  local stamp current
  stamp=$(git_path poe-tick-installed-lockfile)
  current=$(git rev-parse HEAD:pnpm-lock.yaml)
  [[ $(<"$stamp") == "$current" ]] && return 0
  log 'pnpm-lock.yaml changed; running pnpm install --prod --frozen-lockfile'
  # Without a TTY, pnpm aborts a node_modules purge (after a pnpm major bump) that asks to confirm.
  pnpm install --prod --frozen-lockfile --config.confirm-modules-purge=false ||
    die 6 'pnpm install failed; the next tick retries it'
  printf '%s\n' "$current" >"$stamp"
}

main() {
  local repo_dir=${1:-${POE_REPO_DIR:-}}
  [[ -n $repo_dir ]] || die 2 'usage: tick.sh <repo-dir>, or set POE_REPO_DIR'
  cd -- "$repo_dir" 2>/dev/null || die 2 "$repo_dir is not a directory"
  git rev-parse --is-inside-work-tree >/dev/null 2>&1 || die 2 "$repo_dir is not a git work tree"

  # Before clear_leftovers, so a refused profile changes no file.
  select_owned
  clear_leftovers
  check_branch
  check_drift
  refresh_currencies
  seed_install_stamp
  commit_owned
  pull_rebase
  # Before the push, so a failed push does not leave the pulled code on the old node_modules.
  install_if_lockfile_changed
  push
  log 'done'
}

main "$@"
