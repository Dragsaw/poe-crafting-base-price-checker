# Sync host runbook: Raspberry Pi

A Raspberry Pi 3B runs the long-running sync session, the `sync` script's command run by node,
under systemd. Every 4 h a publish tick refreshes the currency rates, commits the tick-owned files
and pushes them to `master`, and that push deploys the site. The PC can stay off. Publishing is an
operator job outside the product (AD-3), so this directory is operator tooling, not a package.

| File | What it is |
|---|---|
| `poe-sync.service` | The sync session. Runs the command of the `sync` script with `node` itself, so that a stop sends exactly one SIGTERM. Removes a stale sync lock before each start. Starts at boot and restarts after a crash. |
| `poe-sync-tick.service` | The publish tick. Stops `poe-sync`, runs `tick.sh`, starts `poe-sync` again, also when the tick fails. |
| `poe-sync-tick.timer` | Starts the tick every 4 h. `Persistent=true` catches up a tick missed while the Pi was off. |
| `tick.sh` | Refreshes the currency rates, commits, rebases, reinstalls dependencies when `pnpm-lock.yaml` changed, and pushes. |
| `set-poesessid.sh` | Writes `POESESSID` into `.env` and restarts `poe-sync`. |

Steps marked **HUMAN** are for the operator only. The agent does every other step over
`ssh <pi-user>@<pi-host>.local` from the PC.

## The prices are old: check this first

The workflow *Price alert* fails when the newest price on the page is older than 14 hours, or when it cannot read
the page. GitHub then mails the account that last changed its schedule or switched it on. The mail usually comes
within 22 hours after the last price, and again every 8 hours while the prices stay old. Open the failed run first:
if a step before the last one failed, GitHub had a problem and nothing was checked. Otherwise look here, also when
the page shows old prices. No mail comes while the workflow is off: `gh workflow list --all` shows it on the PC.
These commands only read. From the PC,
log in with `ssh <pi-user>@<pi-host>.local`, and paste:

```sh
cd <repo-dir>
date -u +%Y-%m-%dT%H:%M:%SZ
systemctl is-active poe-sync poe-sync-tick.timer
COREPACK_ENABLE_DOWNLOAD_PROMPT=0 pnpm sync:auth-status
journalctl -q -u poe-sync --since '-1 hour' | grep -c ', 1 completed'
journalctl -q -u poe-sync --no-pager -n 15
journalctl -q -u poe-sync-tick --no-pager -n 15
```

Read the answers from the top, and stop at the first one that is not healthy. For an answer or a log line that
is not in these tables, ask the agent, and give it these lines.

| Answer | Healthy | If not |
|---|---|---|
| `is-active` | `active` two times | First line `inactive` or `deactivating`, second `active`: a tick runs. Look again after 45 minutes. First line `active`, second `inactive`: sync works, but nothing is published. Use *Resume syncing* (*3. Operate*). Both `inactive`: syncing is paused. Finish the procedure that paused it, then use *Resume syncing*. First line `activating`: sync fails at each start, and the session log names the reason. |
| `profile:` | The profile whose prices you look at | The prices of the other profile stay as they are until you switch (*Switch the profile*). |
| `cookie:` and `hold-off:` | `present, valid`, and `none` or a time that is `past` | *Look at the login first* (*Rotate POESESSID*). For `unreadable`, follow *Broken progress file*. |
| The number | 50 to 65. Half of that without a login. Less when a tick ran in that hour. | Read the last `waiting` line in the table below. |
| The last tick | Not older than 4 hours, and has the line `tick: done` | Find its exit status in *3. Operate*. |

If all of this is healthy, open the *Actions* page of the GitHub repository. The last run of `deploy.yml` must
be green. If its `pnpm check` step names a sync file, follow *Truncated `dataset.json`*.

Sync sends at most 65 searches in an hour, in practice about 61. One search prices one entry, and sync never prices a
pruned entry. On 2026-12-31, the active entries are 2,982 for `rare-jewels` and 1,237 for `crafting-bases`. A full
pass takes about 49 and 20 hours. So a rare-jewel price that is two days old is normal. Without a login, a pass takes
two times as long.

What the session log tells you. Its `waiting until` times are in UTC (`Z`):

| Line | Meaning | Do |
|---|---|---|
| `waiting until … (spreading requests …)` | The normal pace. A long wait also names the limit that causes it. | Nothing |
| `waiting until … (a failed login)` | Pricing stops, for 6 hours at most | *Look at the login first* (*Rotate POESESSID*) |
| `the login check is still open` | An answer did not show if the cookie works | Nothing: sync tries again by itself, after a pause if there is one. If the line comes back for a day, ask the agent, and give it these lines. |
| `the trade API gave no usable answer: …` | The trade site answered with an error, sent a page that sync cannot read, or did not answer. The line shows the evidence: *Check the session cookie* explains its fields. | Read the next `waiting` line, and do what its row says. Give the agent this line too. If only this line comes back for a day, ask the agent. |
| A line with `[withheld]` | The text held a piece of the cookie or its name, so sync does not show it | Nothing. If it comes back, ask the agent, and give it these lines and the lines around them. |
| `waiting until … (a 429)` | The trade site refused a request, because there were too many. Sync waits as long as the answer says, 36 seconds at least. If it names no time, sync waits 1 hour, then 2, 4 and 6 hours. | Nothing |
| `waiting until … (no answer)` | The network or the trade site is down. Sync tries again by itself: after 36 seconds when an error answer names the search limits, and otherwise with longer waits, 6 hours at most. | Look if the network and the trade site work |
| `waiting until … (a trade penalty)`, `a previous chunk set a pause until …` | A pause from before a restart. An older line has the reason. | Nothing |
| `waiting until … (a rejected request …)` | The trade site refused a search as wrong | Ask the agent, and give it these lines |
| `waiting for an input file … (nothing due)` | All prices are fresh | Nothing |
| `waiting for an input file … (a refused input or a league mismatch)` | A file in `data/` is wrong, or the league changed. The line before it has the reason. | For `the configured league … is not one the trade API carries`, follow *After a league change*. Otherwise ask the agent, and give it these lines. |
| `waiting for an input file … (an unexpected failure …)` | Sync failed and tries again by itself. The line before it has the reason. | Look for a full disk with `df -h`. If the line comes back, ask the agent, and give it these lines. |
| `waiting for the lock to be free (…)` | Another sync runs in the same directory | Nothing. After 6 hours, ask the agent, and give it these lines. |
| `the fetch was answered with no readable listing (…)` | Sync found items and could not read a price. The old prices stay. | Nothing for a few entries. If most entries have it, ask the agent, and give it these lines. |
| `saving the pause … failed`, `the pause of this session is not saved` | The disk refused a write, and a restart can lose the pause | Look for a full disk with `df -h`. Ask the agent, and give it these lines. |

**After a league change.** Sync stops until the new league is set:

1. Do not change only `league` in `data/config.json`: `pnpm check` then fails, and the page is not deployed. Ask
   the agent to prepare the change, and give it the log line. The change has the new league name, renewed
   recordings (`fixtures/README.md`), the constant `RECORDED_LEAGUE`, and the tracked list, checked with
   `pnpm tracked:orphans`. It goes to `master` only when `pnpm check` is green. Before that, the agent builds the
   Advisor from `master` and installs it on the PC. An Advisor from before PR #334 refuses the new price file and
   goes on with the prices of the old league.
2. Directly after the next tick, do *Tick now* once (*3. Operate*). A tick refreshes the currency rates before
   it pulls, so only the second tick has the rates of the new league, and no new price can arrive without them.
   Until the first new price, Crafting Bases shows the old prices with the label `Frozen prices`. Rare Jewels
   does not show old prices.
3. If the second tick warns that `pnpm currencies:refresh failed` (*Last ticks*), there are no new rates. The line
   `poe2scout lists no league named …` means that the source does not list the league yet. Run the *Pause syncing*
   block, and do *Tick by hand* once a day. When the warning no longer comes, use *Resume syncing*.
4. Do not revert PR #334 yourself. Ask the agent: it pauses syncing, does *Tick by hand*, and removes
   `lastSearchEmpty` from each entry of `data/dataset.json` in the commit of the revert. Without this, sync stops
   and the page is not deployed. Then it does *Tick by hand* again and resumes syncing.

## Placeholders

Replace these everywhere. Never commit the real values. Record them in
`ops/pi/placeholders.local` on the PC, one `<placeholder>=value` line each. Git ignores that file.
Read it before a step that uses a placeholder. The units in this directory keep `<pi-user>` and
`<repo-dir>`, because the install block in *2. Install the units* fills them in.

| Placeholder | Meaning |
|---|---|
| `<pi-host>` | The hostname set in Raspberry Pi Imager. |
| `<pi-user>` | The user set in Raspberry Pi Imager. |
| `<repo-dir>` | The absolute path of the clone on the Pi, for example `/home/<pi-user>/poe-crafting-base-price-checker`. Use a path with no spaces, because the units put it in `ExecStart=`. |
| `<repo-ssh-url>` | The SSH clone URL of the GitHub repository. |
| `<commit-email>` | The author email of the tick's commits: an address of the operator's GitHub account, or its noreply address `<id>+<login>@users.noreply.github.com`. The repository is public, so the commits show it. |

## 1. Provision

1. **HUMAN: flash the card.** Use a high-endurance microSD card. In Raspberry Pi Imager, choose
   Raspberry Pi OS Lite (64-bit). In the OS customisation, set the hostname `<pi-host>`, the user
   `<pi-user>`, and SSH with public-key authentication only, with the public key of the PC. Set the
   Wi-Fi network and the wireless country. The Pi 3B has only 2.4 GHz Wi-Fi, so choose a 2.4 GHz
   network. Record the user's password: step 3 needs it once. Without a card reader, use a computer
   with an SD slot and a microSD adapter. Do not flash a USB stick instead: a Pi 3B boots from USB
   only after a one-time OTP setting, and many sticks answer its boot ROM too slowly.
2. Check the access from the PC: `ssh <pi-user>@<pi-host>.local true`. A rebuild has a new host
   key, so first remove the old one with `ssh-keygen -R <pi-host>.local`.
3. **HUMAN: allow `sudo` without a password.** The user from Imager needs its password for `sudo`,
   and the agent cannot type it. From the PC, run this and give the password at the prompt.
   `visudo -c` must print `parsed OK`:

   ```sh
   ssh -t <pi-user>@<pi-host>.local "echo '<pi-user> ALL=(ALL) NOPASSWD: ALL' | sudo tee /etc/sudoers.d/010_<pi-user>-nopasswd >/dev/null && sudo chmod 440 /etc/sudoers.d/010_<pi-user>-nopasswd && sudo visudo -c"
   ```

   Then the PC's SSH key gives root on the Pi. Check it with
   `ssh <pi-user>@<pi-host>.local sudo -n true`.
4. Update the OS and install the tools:

   ```sh
   sudo apt-get update && sudo apt-get full-upgrade -y
   sudo apt-get install -y git ca-certificates curl
   ```

5. Turn on the memory cgroup, so that `MemoryMax=` has an effect. Raspberry Pi kernels ship with it
   off. Append ` cgroup_enable=memory cgroup_memory=1` to the single line of
   `/boot/firmware/cmdline.txt`, then `sudo reboot`. After the reboot,
   `cat /sys/fs/cgroup/cgroup.controllers` must list `memory`.
6. Make boot wait for a synchronised clock. The Pi 3B has no clock battery, and `poe-sync.service`
   orders itself after `time-sync.target`:

   ```sh
   sudo systemctl enable systemd-time-wait-sync.service
   timedatectl show -p NTPSynchronized   # NTPSynchronized=yes
   ```

7. Install Node 24 for arm64, at the version that `engines` in `package.json` accepts, and enable
   Corepack so that `pnpm` follows `packageManager`:

   ```sh
   curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
   sudo apt-get install -y nodejs
   node --version
   sudo corepack enable
   ```

8. Make a deploy key and print its public half:

   ```sh
   ssh-keygen -t ed25519 -f ~/.ssh/poe_deploy -N '' -C '<pi-host> deploy key'
   cat ~/.ssh/poe_deploy.pub
   printf 'Host github.com\n  IdentityFile ~/.ssh/poe_deploy\n  IdentitiesOnly yes\n' >> ~/.ssh/config
   chmod 600 ~/.ssh/config
   ```

9. **HUMAN: approve the deploy key.** In the GitHub repository, open *Settings → Deploy keys → Add
   deploy key*, paste the public key, and select *Allow write access*.
10. Trust GitHub's host key and check the deploy key. Write the scanned key to a temporary file
    first, and print its fingerprint:

    ```sh
    ssh-keyscan -t ed25519 github.com > /tmp/github_host_key
    ssh-keygen -lf /tmp/github_host_key
    ```

    Compare the printed `SHA256:` fingerprint with the `ed25519` fingerprint that GitHub publishes
    in *GitHub's SSH key fingerprints* (docs.github.com). Only when they are equal, append the key
    and test the deploy key. When they differ, stop and append nothing.

    ```sh
    cat /tmp/github_host_key >> ~/.ssh/known_hosts && rm /tmp/github_host_key
    ssh -T git@github.com   # "successfully authenticated"
    ```

11. Make a full clone. Do not use `--depth`: the git port reads the author date of
    `data/tracked.json` (AD-12), which a shallow clone does not have.

    ```sh
    git clone <repo-ssh-url> <repo-dir>
    cd <repo-dir>
    git config user.name 'pi sync'
    git config user.email '<commit-email>'
    ```

12. Install the production dependencies. The `prepare` script sets `core.hooksPath`, so the
    commit-msg hook checks the tick's commits:

    ```sh
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0 pnpm install --prod --frozen-lockfile
    git config core.hooksPath   # .githooks
    ```

13. **HUMAN: write `.env`.** The agent never reads or writes this file. Create `<repo-dir>/.env`
    with the `POE_SYNC_USER_AGENT=` line (required) and `chmod 600` it. Set the optional
    `POESESSID` with `set-poesessid.sh` (*Rotate POESESSID* below), never by hand in a shared
    terminal. The optional `POE_SYNC_PROFILE=` line selects the sync profile (*Switch the profile*
    in *3. Operate*). Without it, the Pi syncs `crafting-bases`.

    To copy the `.env` of the PC instead, strip the Windows line ends, which would end each value
    with a carriage return. Run this on the PC in the repository root:

    ```sh
    tr -d '\r' < .env | ssh <pi-user>@<pi-host>.local 'umask 077; cat > <repo-dir>/.env'
    ```

14. **Check the profile before you install the units.** The active profile stands only in `.env`, which
    git ignores. With a wrong profile, the Pi syncs and publishes the frozen files of the other profile,
    and no check stops it. This applies to each rebuild, and to a `.env` that came from the PC.

    1. Ask git which profile the Pi published last. The path in the output shows it:
       `data/dataset.json` is `crafting-bases`, and `data/rare-jewels/dataset.json` is `rare-jewels`.
       No output means that the Pi never published. A later switch of the profile wins over this
       answer: when the card died after a switch and before the first publish, git still names the old
       profile.

       ```sh
       cd <repo-dir>
       git log -1 --author='pi sync' --format='%cd %s' --name-only -- data/dataset.json data/rare-jewels/dataset.json
       ```

    2. Print the profile that `.env` selects:

       ```sh
       COREPACK_ENABLE_DOWNLOAD_PROMPT=0 pnpm sync:auth-status
       ```

       Expected: the `profile:` line names the profile that you want the Pi to sync. After a rebuild,
       that is the profile of step 1, or the profile of a later switch.
    3. If it names the other profile, stop. **HUMAN:** correct the `POE_SYNC_PROFILE=` line in `.env`.
       Then do step 2 again.

## 2. Install the units

Fill in the placeholders, install the units, and start them:

```sh
repo_dir=<repo-dir>
for unit in poe-sync.service poe-sync-tick.service poe-sync-tick.timer; do
  sed -e "s|<pi-user>|$USER|g" -e "s|<repo-dir>|$repo_dir|g" "$repo_dir/ops/pi/$unit" \
    | sudo tee "/etc/systemd/system/$unit" >/dev/null
done
sudo systemctl daemon-reload
sudo systemctl enable --now poe-sync.service poe-sync-tick.timer
systemctl list-timers poe-sync-tick.timer
```

Run this block again after a pull changes `ops/pi/*.service`, `ops/pi/*.timer`, or the `sync`
script in `package.json`, because `poe-sync.service` holds a copy of that script's command. The
tick does not reinstall the units. This check prints nothing while the installed units match the
checkout:

```sh
repo_dir=<repo-dir>
for unit in poe-sync.service poe-sync-tick.service poe-sync-tick.timer; do
  sed -e "s|<pi-user>|$USER|g" -e "s|<repo-dir>|$repo_dir|g" "$repo_dir/ops/pi/$unit" \
    | diff -u "/etc/systemd/system/$unit" -
done
```

## 3. Operate

| Task | Command |
|---|---|
| Session state | `systemctl status poe-sync` |
| Session log | `journalctl -u poe-sync -f` |
| Last ticks | `journalctl -u poe-sync-tick -n 50` |
| Next tick | `systemctl list-timers poe-sync-tick.timer` |
| Tick now | `sudo systemctl start poe-sync-tick.service` |
| Tick by hand, without the unit | `COREPACK_ENABLE_DOWNLOAD_PROMPT=0 bash <repo-dir>/ops/pi/tick.sh <repo-dir>` |
| Pause syncing | The block under *Pause syncing* below |
| Resume syncing | `sudo systemctl enable --now poe-sync poe-sync-tick.timer` |
| Switch the profile | The steps under *Switch the profile* below |

**Pause syncing.** Disable the timer, wait for a running tick to end, then disable the service:

```sh
sudo systemctl disable --now poe-sync-tick.timer
while [ "$(systemctl show -p ActiveState --value poe-sync-tick.service)" = activating ]; do sleep 10; done
sudo systemctl disable --now poe-sync
```

A running tick is `activating`, and its `ExecStopPost` starts `poe-sync` again when it ends. The
wait lets that start happen before the last line stops `poe-sync` for good. `disable --now` keeps
both units off after a reboot.

For a pause of more than about 5 hours, switch the price alert off first. Otherwise GitHub sends up to
three mails a day. Run this on the PC, in the repository, not on the Pi:

```sh
gh workflow disable price-alert.yml
```

After *Resume syncing*, a missed tick can start at once, before there is a new price. So look at the age
of the newest price on the page some hours later, also on the PC:

```sh
node tools/price-alert/price-alert.ts
```

When the time it prints is later than the resume, switch the alert on again. Do not forget this: without
it, nobody is told when the prices stop. From then, GitHub mails the account that switched it on:

```sh
gh workflow enable price-alert.yml
```

The agent may stop and start `poe-sync` and the timer.

A tick through the unit (*Tick now*) always starts `poe-sync` through its `ExecStopPost`, also
while syncing is paused. While paused, use *Tick by hand*: it runs `tick.sh` as `<pi-user>`
without the unit, so nothing starts `poe-sync`. Run it only while `poe-sync` is stopped, because
sync writes the files that the tick commits.

**Sync profiles.** The `POE_SYNC_PROFILE` line of `<repo-dir>/.env` selects what the Pi syncs
(AD-46): `crafting-bases` or `rare-jewels`. An absent line, or a line with nothing at all after `=`,
means `crafting-bases`. Do not leave spaces after `=`: Node then takes the next line of `.env` as the
value, and both the service and the tick refuse it. The service and the tick read the same line. Set
the variable only in `.env`: a variable in the environment of the unit wins for the service, and the
tick does not read it. A tick owns the three sync files of the active profile and the rates file, four
files in all:

| Profile | Sync files | Rates file |
|---|---|---|
| `crafting-bases` | `data/dataset.json`, `data/sync-progress.json`, `data/sync-report.json` | `data/currencies.json` |
| `rare-jewels` | `data/rare-jewels/dataset.json`, `data/rare-jewels/sync-progress.json`, `data/rare-jewels/sync-report.json` | `data/currencies.json` |

The files of the other profile are frozen: a change in one of them is drift.

**Switch the profile.** The steps are the same in both directions:

1. Run the *Pause syncing* block.
2. Publish the last output of the old profile. Do not use *Tick now*: its `ExecStopPost` starts
   `poe-sync` under the old profile, which then writes files that no tick published.

   ```sh
   COREPACK_ENABLE_DOWNLOAD_PROMPT=0 bash <repo-dir>/ops/pi/tick.sh <repo-dir>; echo "status $?"
   ```

   Expected: the last line is `status 0`. For `status 3`, follow *Files of the other profile*, and do
   this step again. For any other status, repair it with the exit-status table and *4. Recovery*, but
   do not resume syncing there, and do this step again. Do not go on before you see `status 0`.
   Before a switch to rare jewels, also check that the rates have a price for the Mirror of Kalandra:

   ```sh
   grep -c '"mirror"' <repo-dir>/data/currencies.json
   ```

   Expected: `1`. For `0`, tick by hand once more: the first tick that pulls a new version still refreshes with
   the old one. If it stays `0`, the tick prints `currencies:refresh: warning: mirror: …`: the source has no
   Mirror price now. You can go on, but sync then counts a listing in Mirrors as 0 Divine.
3. **HUMAN: edit the profile line in `<repo-dir>/.env`.** Write no spaces after `=`:
   - From crafting bases to rare jewels: `POE_SYNC_PROFILE=rare-jewels`.
   - From rare jewels to crafting bases: `POE_SYNC_PROFILE=crafting-bases`, or remove the line.
4. Check the `profile:` line of `pnpm sync:auth-status` (*Check the session cookie*).
   Expected: the new profile.
5. Resume syncing. Expected: the session log shows no refusal.

A build that cannot sync the selected profile, or an unknown value, makes `poe-sync` exit with
status 1, and systemd restarts it each minute. The session log names the reason. Set the old
profile back until a build that can sync the new one is on the Pi.

**A forgotten tick.** When step 2 of a switch was omitted, the next tick exits with status 3 and names
sync files of the old profile. Keep the new profile. Do not edit `.env`.

1. Run the *Pause syncing* block.
2. Follow *Files of the other profile* for the named files.
3. Run *Tick by hand* with its status:

   ```sh
   COREPACK_ENABLE_DOWNLOAD_PROMPT=0 bash <repo-dir>/ops/pi/tick.sh <repo-dir>; echo "status $?"
   ```

   Expected: `status 0`. This tick pushes your commit and its own. For any other status, do not go on.
4. Resume syncing.

**Files of the other profile.** A tick that exits with status 3 can name sync files of the profile that
is not active. Such a file is one of two things: output that no tick published yet, or a wrong write to
a frozen file. The tick cannot tell them apart, so you decide. Never commit a wrong write, because it
changes frozen data on the site. Syncing must be paused.

1. Read the paths after `dirty path outside the tick-owned list:`. Go on only with sync files of the
   other profile (*Sync profiles*). Clean each other path by hand first.
2. Find when the Pi last published the `dataset.json` of that profile. The Pi commits as `pi sync`.
   `<sync-dir>` is `data` for `crafting-bases` and `data/rare-jewels` for `rare-jewels`:

   ```sh
   cd <repo-dir>
   git log -1 --author='pi sync' --date=format-local:'%Y-%m-%d %H:%M:%S' --format=%cd -- <sync-dir>/dataset.json
   ```

   Expected: one time, or nothing when it was never published.
3. Find how far back the session log goes. It can be shorter, because old lines are removed, and a log
   that is only in memory ends at a reboot:

   ```sh
   journalctl -q -u poe-sync -o short-iso | head -n 1
   ```

   Expected: a line with a time before the time of step 2. The log is then complete. In each other case
   it is not complete: a later time, no line, or no time in step 2.
4. List the runs since then that can have written files. Put the time of step 2 in the command. When
   step 2 printed nothing, leave out `--since '<time>'`:

   ```sh
   journalctl -q -u poe-sync --since '<time>' | grep 'pnpm sync: ' \
     | grep -vE 'pnpm sync: (waiting|deferred until|busy,|stopped|authenticated|unauthenticated|hold-off reason)'
   ```

   A line with ` completed: ` names what the run priced. A line of `rare-jewels` contains
   `rare-jewel-`. A line of `crafting-bases` does not. Each other line, such as
   `yielded, 0 completed` after a 429 or an error message, is a run that can also have written files. It
   does not name its profile.
5. Decide. Use the first line that applies:
   - The only path is a `sync-progress.json`, and you removed a login time from it (*Rotate POESESSID*): the
     commit of that procedure is missing. Do step 6.
   - A line with ` completed: ` belongs to the other profile: the files are its unpublished output. Do
     step 6.
   - The log is not complete, or a line has no ` completed: `: you are not sure. Do step 8.
   - The log is complete, and there is no line, or each line belongs to the active profile: this is a wrong
     write. Do step 7.
6. Commit the unpublished output, with each path that the tick named. Then this procedure is done:

   ```sh
   cd <repo-dir>
   git add -- <the named paths>
   git commit -m 'chore(data): sync dataset'
   ```

   Expected: `git status --short` no longer lists these paths.
7. Undo the wrong write. First do *Copy the sync files aside* (*4. Recovery*). When a named path is a
   `sync-progress.json`, also do *Check the pause times* (*4. Recovery*). Then, for each named path:

   ```sh
   cd <repo-dir>
   git checkout -- <path>
   ```

   Expected: `git status --short` no longer lists the path. If git answers `did not match any file(s)`,
   git has no copy: follow *Untracked sync file* (*4. Recovery*). Report the wrong write, because it is
   a defect. Then this procedure is done.
8. When you are not sure, delete nothing and commit nothing. Do *Copy the sync files aside*
   (*4. Recovery*), and leave syncing paused. Send the owner the output of steps 2 to 4 and of this
   command, and ask if the files are unpublished output or a wrong write:

   ```sh
   git -C <repo-dir> diff --stat
   ```

   After the answer, do step 6 for unpublished output, or step 7 for a wrong write.

**One syncer at a time.** The sync lock is per checkout: `data/sync.lock` is git-ignored and local,
so a sync on the PC does not see the lock of the Pi. `poe-sync.service` removes the lock before
each start, which is safe only because systemd runs one session per checkout. All hosts share one
rate budget, and a PC sync of the same profile also makes the next rebase of the Pi conflict on the
`dataset.json` of that profile.
Do not commit `data/currencies.json` on the PC while the Pi syncs, either. Every tick commits
refreshed rates before it pulls, so the next rebase of the Pi conflicts and the tick exits with
status 4.

**PC hand-off.** To sync on the PC:

1. Run the *Pause syncing* block on the Pi.
2. Run *Tick by hand* on the Pi. It publishes the data of the Pi. Go on only when it exits with status 0.
3. On the PC, pull and sync. Run `pnpm currencies:refresh` when the rates matter for the run,
   because the paused Pi does not refresh them. The PC syncs the profile of its own `.env`. Commit
   the three sync files of that profile (*Sync profiles*), and `data/currencies.json` when you
   refreshed it, and push.

To give syncing back to the Pi:

1. On the Pi, run `git -C <repo-dir> pull --rebase`. The tree of the Pi is clean after step 2 of
   the hand-off, so the pull takes the data and the rates of the PC. Do not start with a tick: a
   tick commits refreshed rates before it pulls, and that commit conflicts with a rates commit of
   the PC.
2. Run *Tick by hand* on the Pi.
3. Resume syncing on the Pi.

**Nobody curates on the Pi.** Edit `data/tracked.json`, `data/rare-jewels/tracked.json` and the code
on the PC and push. The next tick pulls the change, and a code deploy rides the same tick. The tick
refuses to commit when a path other than the four tick-owned files of the active profile
(*Sync profiles*) is dirty or untracked. It logs each such path and exits with status 3. Clean the
path by hand. When a path is a sync file of the other profile, follow *Files of the other profile*
above instead: it can hold data that no tick published.
Git-ignored files, such as `.env` and the sync lock, are not drift.

**What a tick does.** It reads `POE_SYNC_PROFILE` from `.env` with the parser of Node, and does not
run the file as a script. It refuses an unknown value before it changes a file, and never prints
the value. It removes a stale `.git/index.lock` or `.git/HEAD.lock`, ends a half-done rebase, and
removes a `data/currencies.json.tmp` that a power cut during a refresh left behind. A half-done rebase
is what a power cut or a timeout of an earlier tick leaves. The tick does not abort it, because that
drops what sync wrote since. It keeps each sync file whose content git does not have, and with a new `dataset.json`
also the progress and the report beside it. When the dataset or the progress file is cut off or absent, it can
combine two versions. Then it empties the `completed` list of the progress file and keeps the pause times, so
that sync prices each entry again. It sets each other file to the version of the local `master`.
It copies an unreadable file to `.git/poe-tick-unreadable-<name>.<random>` first, and the diff of other
edited files to `.git/poe-tick-edits.<random>`. A warning names each copy, and also an empty file, which
needs none. When git cannot make that diff, the warning says so. Delete a copy when nobody needs it. A tick
that stops on the way loses nothing, and the next tick does the steps again. The tick also logs the full commit ids of `master` and `HEAD`. When the
rebase stopped at an earlier one of several local commits, sync went on from an older dataset. The prices of
the later commits are then not in the new dataset, but in that `master` commit:
`git show <commit>:<path>` prints a file of it. The next pass prices these entries again. It checks that `master`
is checked out and that no other path is dirty. It runs `pnpm currencies:refresh`, which rewrites
`data/currencies.json` from poe2scout while `poe-sync` is stopped, so the restarted `poe-sync`
reads the new rates. A failed refresh does not fail the tick: the tick logs a warning, restores
`data/currencies.json` with `git checkout HEAD --`, and publishes the sync data as usual. It
commits the four tick-owned files of the active profile as `chore(data): sync dataset`, or skips the
commit when they did not change. It commits the deletion of an owned file too, and an owned file that
never existed is no error. Then it runs `git pull --rebase`. When `pnpm-lock.yaml` differs from the one last installed, it runs
`pnpm install --prod --frozen-lockfile --config.confirm-modules-purge=false` before the push.
The last flag lets pnpm purge `node_modules` without a prompt, for example after a pnpm major
bump, because the tick has no terminal. The install runs before the push so a failed push does not leave the
pulled code on the old dependencies. Last, it runs a plain `git push --no-verify`, never a
force-push, also when it made no commit. `--no-verify` skips the pre-push hook, which runs
`pnpm check` and needs the dev dependencies. `deploy.yml` still gates the deploy on `pnpm check`.
A failure ends the tick with a non-zero status, and the local commit stays for the next tick. A
failed install runs again in the next tick.

| Exit status | Meaning |
|---|---|
| 2 | Wrong setup: no repository directory, no git work tree, detached `HEAD`, another branch, a running git process, an unknown `POE_SYNC_PROFILE`, or a `.env` that node cannot read. Also a half-done rebase that the tick cannot end safely: a rebase of another branch, a `git am`, a branch `master` that git cannot read, a sync file that node cannot read, or an unreadable progress file next to unpublished prices (*Unreadable progress file in a half-done rebase* in *4. Recovery*). The rebase and the sync files are then unchanged. For each case with no other procedure, follow *A tick that needs a person* in *4. Recovery*. |
| 3 | Drift guard. The log names the paths. For a sync file of the other profile, follow *Files of the other profile*. Clean each other path by hand. |
| 4 | `git pull --rebase` failed. A conflicting rebase was aborted. For `CONFLICT` in the log, follow *Rebase conflict* in *4. Recovery*. For a network error, wait for the next tick. |
| 5 | `git push` failed. The next tick tries again. |
| 6 | `pnpm install` failed. The next tick tries again. |
| Other non-zero | An unexpected failure. The ERR trap logs the line, the status and the command. |

While syncing is paused, no next tick comes by itself: use *Tick by hand* again. When the next tick fails in the
same way and no procedure helps, follow *A tick that needs a person*.

### Rotate POESESSID

The cookie is the login of sync. Without it, sync works at half the pace. After a refused login, sync does not
try any cookie for 24 hours, also not a new one, and it stops pricing for up to 6 hours. So replace a dead
cookie soon.

**Look at the login first.** On the Pi, print the newest line that says something about the cookie:

```sh
journalctl -q -u poe-sync --since '-2 days' \
  | grep -E 'login check is still open.* cf-mitigated=challenge|pnpm sync: authenticated|unauthenticated \((expired|probe-rejected|not-elevated|absent|malformed)\)' \
  | tail -n 1
```

Use the first row that fits:

| The line has | Meaning | Do |
|---|---|---|
| `: authenticated` | The cookie works, also when `hold-off:` shows a time that is `past` | Nothing. To replace it anyway, do *Set the cookie*. |
| `the login check is still open` | Cloudflare stopped a request. The cookie can be good. | Nothing. Sync pauses for 6 hours, and then tries the cookie again. |
| `unauthenticated` and `cf-mitigated=challenge` | Cloudflare stopped two requests in 24 hours (AD-30). The cookie can be good. | Nothing. After a pause, sync works at half the pace until the hold-off ends. Then it tries the cookie again. |
| `(absent)` or `(malformed)`, and `hold-off:` shows `none` or a time that is `past` | There is no cookie in `.env`, or its form is wrong | *Set the cookie* |
| `unauthenticated`, anything else | The cookie does not work | *Use a new cookie at once* |
| No line | Sync did not use a cookie yet | *Set the cookie* |

**Set the cookie.** **HUMAN:** from the PC, run

```sh
ssh -t <pi-user>@<pi-host>.local <repo-dir>/ops/pi/set-poesessid.sh
```

and paste the cookie at the hidden prompt. The script replaces or adds only the `POESESSID=` line
of `.env`, keeps the other lines, sets mode 600, and restarts `poe-sync` if it runs. When a tick runs at
that moment, the script does not restart `poe-sync`, and the tick starts it with the new value at its
end.

**Use a new cookie at once.** The hold-off and the pause are in the progress files of both profiles. This
procedure removes them.

1. Run the *Pause syncing* block. Do this first, because a session that stops can still write these times.
   Syncing stays paused until step 7.
2. Tick, so that git has all prices before you change a file:

   ```sh
   COREPACK_ENABLE_DOWNLOAD_PROMPT=0 bash <repo-dir>/ops/pi/tick.sh <repo-dir>; echo "status $?"
   ```

   Expected: `status 0`. If `status 3` names only a `sync-progress.json`, an earlier run of this procedure
   stopped before step 5: do step 5, and then this step again. For any other status, leave syncing paused, and
   use the exit-status table.
3. Print the time now, the saved times, and the pauses that came from a login:

   ```sh
   cd <repo-dir>
   date -u +%Y-%m-%dT%H:%M:%SZ
   grep -sHoE '"(notBefore|authHoldOffUntil)": *"[^"]*"' data/sync-progress.json data/rare-jewels/sync-progress.json
   journalctl -q -u poe-sync --since '-2 days' | grep -F '(a failed login)'
   ```

   Choose `<fields>`:
   - Each `notBefore` that is later than now is also in a line with `(a failed login)`:
     `authHoldOffUntil notBefore`.
   - In each other case: `authHoldOffUntil`. A later `notBefore` is then a pause for another reason, and sync
     waits until it is past. Never remove only `notBefore`: sync then searches without a login and does not know
     how many searches are left.
4. Remove the times. Paste the whole block at once:

   ```sh
   (
     set -eu
     cd <repo-dir>
     node -e '
       const fs = require("node:fs");
       const [fields, ...files] = process.argv.slice(1);
       for (const file of files.filter((name) => fs.existsSync(name))) {
         const progress = JSON.parse(fs.readFileSync(file, "utf8"));
         const found = fields.split(" ").filter((field) => field in progress);
         if (found.length === 0) continue;
         for (const field of found) delete progress[field];
         fs.writeFileSync(file + ".tmp", JSON.stringify(progress, null, 2) + "\n");
         fs.renameSync(file + ".tmp", file);
       }
     ' '<fields>' data/sync-progress.json data/rare-jewels/sync-progress.json
     echo REMOVED
     git status --short
   )
   ```

   Expected: a line `REMOVED`, and then the changed files. If node prints an error, a progress file is bad:
   follow *Broken progress file* (*4. Recovery*), and do this step again.
5. If that list has the `sync-progress.json` of the profile that is not active (*Sync profiles*), commit it.
   The next tick otherwise exits with status 3. `<path>` is that file:

   ```sh
   cd <repo-dir>
   git commit -m 'chore(data): end the login hold-off' -- <path>
   ```

   Expected: `git status --short` no longer lists it. The next tick pushes the commit, and it publishes the file
   of the active profile without your help.
6. **HUMAN:** do *Set the cookie*. It does not start a paused `poe-sync`. Then check the result on the Pi:

   ```sh
   cd <repo-dir>
   COREPACK_ENABLE_DOWNLOAD_PROMPT=0 pnpm sync:auth-status
   ```

   Expected: `cookie: present, valid` and `hold-off: none`. For another `cookie:`, set it again. For another
   `hold-off:`, start again with step 2.
7. Resume syncing, and look at the session log after some minutes:
   - `authenticated: leg=probe`: the new cookie works.
   - `the login check is still open`, or `unauthenticated` with `cf-mitigated=challenge`: Cloudflare answered, not
     the trade site. Change nothing. Sync tries the cookie again by itself.
   - `unauthenticated`, anything else: the new cookie does not work either. Copy it again from the browser while
     you are logged in on the trade site, and start again with step 1.

If you stop on the way, start again with step 1. Syncing stays paused until you do step 7, also after a reboot.

### Check the session cookie

The agent may run this. It sends no request, writes nothing and never prints the cookie:

```sh
ssh <pi-user>@<pi-host>.local 'cd <repo-dir> && COREPACK_ENABLE_DOWNLOAD_PROMPT=0 pnpm sync:auth-status'
```

It prints five lines, or exits with status 1 and names the allowed values when `POE_SYNC_PROFILE` is
unknown:

- `cookie:` whether `.env` holds a `POESESSID`, and whether its shape is `valid` or `malformed`.
- `hold-off:` `none`, `until <time> (written <time>), active`, or `until <time>, past`. It reads the progress
  files of both profiles and shows the time that decides (AD-30), so a switch does not end a hold-off. For each progress
  file that it cannot read, the line shows `unreadable <path>` (*Broken progress file* in
  *4. Recovery*). `written` is derived as `until` minus 24 h: the time of the progress
  write that set the hold-off, not the exact time of the failure. While the hold-off is active, sync sends no
  probe (AD-30), also with a rotated cookie (*Use a new cookie at once*). A time that is `past` holds nothing
  off. A time without milliseconds is the time of a Cloudflare challenge that is no verdict on the cookie (AD-30).
- `last outcome:` the last outcome that a probe or a cookie response settled, with its time and
  command, or `none recorded`. It comes from `.sync-auth-status.json` in the repository root. Git
  ignores that file. The states `absent`, `malformed`, `held-off` and `not-probed` are not
  recorded there, because the first two lines show them. When `.env` changed after the record,
  the line ends with `(before the last .env change)`: the outcome can be about an older cookie. Any
  edit of `.env` causes this, also one that only switches the profile. The cookie is then the same,
  and the outcome still applies to it.
- `profile:` the active profile, `crafting-bases` or `rare-jewels`.
- `search limits:` the search limits of the trade API, for example
  `<rule> <hits> per <seconds> s, <hits> per <seconds> s (at <time>)`, with `;` between two rules, or
  `none recorded`. They come from the last search answer that a sync recorded in
  `.sync-auth-status.json`, and the time is when that answer arrived. They are evidence for the
  operator (OQ-49).

The journal keeps every outcome line. `probe-rejected` (the first search was refused), `not-elevated` (the first
search was answered as logged out) and `expired` (a later request showed that the login ended) each start the
same 24-hour hold-off. The first and the last also stop pricing for up to 6 hours:

```sh
journalctl -u poe-sync --since '-2 days' | grep -E 'pnpm sync(:batch)?: (un)?authenticated|hold-off reason|login check is still open|a failed login'
```

An outcome line that a response settled ends with evidence, for example
`pnpm sync: unauthenticated (expired): leg=fetch status=403 policy=- rules=- cf-ray=… server=cloudflare cf-mitigated=challenge content-type=text/html body="<!DOCTYPE…"`.
A missing value prints `-`, and each header value is cut to 160 characters. The fields are:

| Field | Meaning |
|---|---|
| `leg` | The request that settled the outcome: `probe` (the first search of the process, which carries the cookie), `search` or `fetch`. A line `the login check is still open` has the same fields and can have each `leg`. It settles nothing. |
| `status` | The HTTP status of the answer. |
| `policy`, `rules` | The `X-Rate-Limit-Policy` and the rule names of `X-Rate-Limit-Rules` of the answer. |
| `cf-ray`, `server`, `cf-mitigated`, `content-type` | The same response headers. `cf-ray` identifies the request at Cloudflare. |
| `body` | The first 160 characters of a body that is not JSON, with the cookie redacted. `[withheld]`, here or in a header field: the text held a piece of the cookie or its name, so sync does not show it. |
| `error-code` | Only for a JSON body: the numeric `error.code` of the trade API. Nothing else of a JSON body is shown. |
| `baseline` | Only in old lines, as is the outcome `probe-failed`. Sync no longer writes them. |

A line `the trade API gave no usable answer` has the same fields, and its `leg` can also be the league check
(`trade-data-get`). With `status=200`, sync could not read the answer: a `body` with HTML is a page and not prices. When no answer came, it has only `leg`, `error` (the kind of error, for example `TimeoutError`) and
sometimes `code` (for example `ECONNRESET`). It says nothing about the cookie: do not rotate the cookie because of it.

How to read the evidence of a login line:

- `rules=` with more than one name, for example `Account,Ip`: the login works.
- `status=401` or `403` with `server=cloudflare`, a `cf-mitigated` value or an HTML body: Cloudflare
  answered, not the trade API. The cookie can still be good.
- `status=401` or `403` with an `error-code` and no `cf-mitigated`: the trade API refused the cookie.
  Rotate it (*Rotate POESESSID*).
- `status=200` with one name or none in `rules`: the trade API
  answered the cookie request as an unauthenticated one (AD-30).
- `unauthenticated (held-off): until X, written Y`: a failure earlier than this run. `Y` is
  derived (see `hold-off:` above). The next line, `hold-off reason: <recorded line> (recorded <time>)`,
  shows the recorded outcome, or `hold-off reason: not recorded`.

### Measure CPU and memory after the first pass

After the first full pass over the tracked list, measure the cost of one entry on the Pi. Each
tick restarts `poe-sync`, which resets its CPU and memory counters. So take both samples between
two ticks, one hour apart, or stop the timer for the window with
`sudo systemctl stop poe-sync-tick.timer` and start it again after the second sample. At the first
sample, note the time. At each sample, run:

```sh
systemctl show poe-sync -p CPUUsageNSec -p ActiveEnterTimestamp
cat /sys/fs/cgroup/system.slice/poe-sync.service/memory.peak
```

`ActiveEnterTimestamp` must be the same in both samples. At the second sample, count the entries
of the window:

```sh
journalctl -u poe-sync --since '<time of the first sample>' | grep -c ', 1 completed'
```

CPU per entry is the `CPUUsageNSec` difference divided by the number of entries in the window.
Also compute the average load: the difference divided by 3600 s. Write the numbers in the pull
request or issue that records the measurement. Only if CPU is high, meaning the session
averages more than half a core or `memory.peak` comes near `MemoryMax`, append an entry to
`docs/stories/deferred-work.md`: cache the parsed inputs in the session, keyed by
`inputSignature`. Otherwise add nothing.

## 4. Recovery

Do the steps in order, and do not go on when a result differs from the expected one. `<sync-dir>` is
`data` for `crafting-bases` and `data/rare-jewels` for `rare-jewels`.

**Check the pause times.** The progress file of each profile also holds a trade pause (`notBefore`) and
the cookie hold-off (`authHoldOffUntil`). An older copy from git can lack a newer time, and sync then
sends requests during a pause. Do this before you replace or move a `sync-progress.json`, while syncing
is paused:

1. Print the times, and the present time:

   ```sh
   cd <repo-dir>
   grep -sHoE '"(notBefore|authHoldOffUntil)": *"[^"]*"' data/sync-progress.json data/rare-jewels/sync-progress.json
   date -u +%Y-%m-%dT%H:%M:%SZ
   ```

   Expected: the last line is the present time. Each line above it is one pause.
2. If a pause time is later than the present time, wait until it is past. Leave syncing paused.
3. A progress file can lack a time in two cases: it is cut off, or the disk refused a write. Then look in the
   session log:

   ```sh
   journalctl -u poe-sync --since '-2 days' \
     | grep -E 'waiting until .*\((a 429|a failed login|a rejected request|a trade penalty)|deferred until|unauthenticated|login check is still open|pause .*(failed|not saved)' | tail
   ```

   Wait until each `until` time is past. After a line with `unauthenticated (expired)`, `(probe-rejected)` or
   `(not-elevated)`, wait 24 h from the time of that line. A line with `failed` or `not saved` has no time:
   the lines before it have one.

**Copy the sync files aside.** No step of this runbook deletes or replaces a sync file that is not saved
outside the checkout. This block saves the sync files of both profiles. Do it while syncing is paused:

```sh
(
  set -eu
  cd <repo-dir>
  aside=$(mktemp -d "$HOME/poe-sync-aside-XXXXXX")
  for file in data/dataset.json data/sync-progress.json data/sync-report.json \
    data/rare-jewels/dataset.json data/rare-jewels/sync-progress.json data/rare-jewels/sync-report.json; do
    if [ -e "$file" ]; then cp --parents "$file" "$aside/"; fi
  done
  echo "COPIED to $aside"
)
```

Expected: the last line starts with `COPIED to`. If it does not, do not go on. Delete the directory only
when you are sure that nobody needs the files.

**Rebase conflict.** A sync on another host changed the same files, and each tick exits with
status 4. Each failed tick leaves one more local commit. This recovery works for any number of
them: it sets the checkout to the remote and commits the data of the Pi once. A rates refresh on
the PC conflicts on `data/currencies.json` the same way, and this recovery covers it too. The data
of the Pi is the newer data when the Pi is the only syncer.

1. Run the *Pause syncing* block (*3. Operate*).
2. Save the sync files of both profiles, set the checkout to the remote, and copy the files back. Paste
   the whole block at once:

   ```sh
   (
     set -eu
     cd <repo-dir>
     outputs='data/dataset.json data/sync-progress.json data/sync-report.json
       data/rare-jewels/dataset.json data/rare-jewels/sync-progress.json data/rare-jewels/sync-report.json'
     keep=$HOME/poe-sync-recovery
     if [ -e "$keep" ]; then echo "STOP: $keep exists. Do 'Finish a stopped recovery'."; exit 1; fi
     mkdir "$keep" "$keep/rebase.part" "$keep/all.part" "$keep/unmerged"
     echo "saving the sync files in $keep"
     if [ -d "$(git rev-parse --git-path rebase-merge)" ] || [ -d "$(git rev-parse --git-path rebase-apply)" ]; then
       # The abort drops what sync wrote since the rebase stopped. An unmerged file can hold conflict markers.
       for file in $outputs; do
         if [ ! -e "$file" ]; then continue; fi
         written=$(git diff --name-only -- "$file"; git ls-files --others -- "$file")
         unmerged=$(git ls-files --unmerged -- "$file")
         if [ -n "$unmerged" ]; then
           cp --parents "$file" "$keep/unmerged/"
         elif [ -n "$written" ]; then
           cp --parents "$file" "$keep/rebase.part/"
         fi
       done
       sync
       mv "$keep/rebase.part" "$keep/rebase"
       # Git refuses the abort when an untracked file is in its way.
       git ls-files -z --others -- $outputs | xargs -0 -r rm --
       git rebase --abort
       cp -r "$keep/rebase/." .
     fi
     echo "the Pi was at commit $(git rev-parse HEAD)"
     git fetch origin
     base=$(git merge-base origin/master HEAD)
     for dir in data data/rare-jewels; do
       # All three together, so that the progress matches the prices.
       set -- "$dir/dataset.json" "$dir/sync-progress.json" "$dir/sync-report.json"
       changed=$(git diff --name-only "$base" -- "$@"; git ls-files --others -- "$@")
       if [ -n "$changed" ]; then
         for file in "$@"; do
           if [ -e "$file" ]; then cp --parents "$file" "$keep/all.part/"; fi
         done
       fi
     done
     sync
     mv "$keep/all.part" "$keep/all"
     git reset --hard origin/master
     cp -r "$keep/all/." .
     sync
     touch "$keep/recovered"
     echo "RECOVERED. A copy of the files stays in $keep"
   )
   ```

   Expected: the last line starts with `RECOVERED`. If it does not, leave syncing paused, delete nothing,
   and do *Finish a stopped recovery* below. Note the commit id after `the Pi was at commit`: when the
   rebase stopped at an earlier one of several local commits, newer prices can be only in that commit.
   `git show <commit>:<path>` prints a file of it.
3. Tick:

   ```sh
   COREPACK_ENABLE_DOWNLOAD_PROMPT=0 bash <repo-dir>/ops/pi/tick.sh <repo-dir>; echo "status $?"
   ```

   - `status 0`: the data is published. Do step 4.
   - `status 3`: the Pi also had unpublished files of the other profile. Leave syncing paused, follow
     *Files of the other profile* (*3. Operate*), and do step 3 again.
   - `status 4`: the remote changed again. Do *Finish a stopped recovery*.
   - Any other status: leave syncing paused, and use the exit-status table.
4. Only after `status 0`, rename the directory of the saved files. Do this also during a switch of the
   profile, because step 2 does not start while the directory exists:

   ```sh
   mv "$HOME/poe-sync-recovery" "$HOME/poe-sync-recovery-$(date +%Y%m%d-%H%M%S)"
   ```

5. Resume syncing. When you came here from another procedure, omit this step and go back to it.

   ```sh
   sudo systemctl enable --now poe-sync poe-sync-tick.timer
   ```

**Finish a stopped recovery.** Step 2 of *Rebase conflict* stopped before `RECOVERED`, or it printed
`STOP`. The good files can then be only in `$HOME/poe-sync-recovery`.

1. Run the *Pause syncing* block. Then list the directory:

   ```sh
   ls "$HOME/poe-sync-recovery"
   ```

   If the list has no `recovered`, and syncing ran after the stop, go no further, and ask: the checkout
   can hold newer files than the directory.
2. Do *Copy the sync files aside*.
3. Paste the whole block at once. If it stops, repair the cause that it names, and run it again:

   ```sh
   (
     set -eu
     cd <repo-dir>
     keep=$HOME/poe-sync-recovery
     if [ ! -d "$keep" ]; then echo "NOTHING TO FINISH"; exit 1; fi
     if [ -d "$keep/all" ] && [ ! -e "$keep/recovered" ]; then
       git reset --hard origin/master
       cp -r "$keep/all/." .
       sync
       touch "$keep/recovered"
       echo "RECOVERED. A copy of the files stays in $keep"
       exit 0
     fi
     if [ -d "$keep/rebase" ] && [ ! -e "$keep/recovered" ]; then
       if [ -d "$(git rev-parse --git-path rebase-merge)" ] || [ -d "$(git rev-parse --git-path rebase-apply)" ]; then
         (cd "$keep/rebase" && find . -type f -print0) | xargs -0 -r git ls-files -z --others -- | xargs -0 -r rm --
         git rebase --abort
       fi
       cp -r "$keep/rebase/." .
       sync
     fi
     mv "$keep" "$keep-$(date +%Y%m%d-%H%M%S)"
     echo "START AGAIN"
   )
   ```

   What it does depends on the place of the stop:

   | In the directory | The stop was | The block |
   |---|---|---|
   | `recovered` | After `RECOVERED`. The checkout is good. | Changes no file of the checkout |
   | `all`, no `recovered` | After the save of all files | Sets the checkout to the remote, and copies `all` back |
   | `rebase`, no `all` | At the abort, or before the save of all files | Ends the abort, and copies `rebase` back |
   | None of these | Before the first change | Changes no file of the checkout |
4. Read the last line:
   - `RECOVERED`: go on with step 3 of *Rebase conflict*.
   - `START AGAIN`: the checkout has all files of the Pi again, and the directory has a new name. If the
     tick of *Rebase conflict* already printed `status 0`, go on with its step 5. Otherwise do its step 2.
   - `NOTHING TO FINISH`: step 2 stopped before it changed a file. Do step 2 of *Rebase conflict*.

The tick refreshes the rates, or keeps the remote's rates when the refresh fails. It commits the
changed sync files of the active profile and the rates as `chore(data): sync dataset` and pushes. Do not
use `git rebase --continue`, `--ours` or `--theirs`: with more than one local commit, the rebase stops
again for each of them.

To keep the remote's data instead, do *Check the pause times* after step 1. Then do step 2, and only after
`RECOVERED` run this command. It drops the unpublished data of both profiles in each file that git
tracks. The copy stays in `$HOME/poe-sync-recovery`:

```sh
git -C <repo-dir> reset --hard origin/master
```

Expected: the last line starts with `HEAD is now at`. Go on with step 3.

**Truncated `dataset.json`.** A sync file can be empty or cut off after a power cut during a git checkout, or
on a damaged card. Sync itself no longer causes this: it writes `<file>.tmp`, and then renames it. The deploy
gate reads all six files, and a bad one stops the deploy. Check the six sync files of both profiles:

```sh
cd <repo-dir>
for file in data/dataset.json data/sync-progress.json data/sync-report.json \
  data/rare-jewels/dataset.json data/rare-jewels/sync-progress.json data/rare-jewels/sync-report.json; do
  [ -e "$file" ] || continue
  node -e "JSON.parse(require('node:fs').readFileSync(process.argv[1], 'utf8'))" "$file" 2>/dev/null || echo "BAD: $file"
done
```

Expected: nothing. For each `BAD:` line, follow *Restore a sync file*. A file that the deploy gate refuses
can also be valid JSON, and then no line shows it. When it belongs to the profile that is not active, no sync
rewrites it: follow *Damaged file of the other profile*.

**Broken progress file.** A sync reads the progress files of both profiles, so a broken one of either
profile stops the sync of both. `pnpm sync:auth-status` shows `unreadable <path>` for it. Follow
*Restore a sync file*. After a restore of a file of the other profile, a running session continues at its
next poll. After a restore of a file of the active profile, it can wait up to six hours, and a restart
ends the wait. *Restore a sync file* stops and starts the session, so there is no wait.

**Unreadable progress file in a half-done rebase.** A tick exits with status 2 and names a
`sync-progress.json`. The file can hold a trade pause, and other sync files hold prices that git does not
have. So the tick changes nothing until you do these steps. `<path>` is the named file.

1. Run the *Pause syncing* block.
2. Do *Check the pause times*. The file is cut off, so also do its step 3.
3. Do *Copy the sync files aside*. Go on only after `COPIED to`.
4. Move the bad file out of the checkout. Do not delete it:

   ```sh
   (
     set -eu
     cd <repo-dir>
     aside=$(mktemp -d "$HOME/poe-sync-aside-XXXXXX")
     mv <path> "$aside/"
     echo "MOVED to $aside"
   )
   ```

   Expected: the last line starts with `MOVED to`. When the tick named two files, do this for each. If `mv`
   says that the file does not exist, an earlier paste moved it: go on with step 5.
5. Tick:

   ```sh
   COREPACK_ENABLE_DOWNLOAD_PROMPT=0 bash <repo-dir>/ops/pi/tick.sh <repo-dir>; echo "status $?"
   ```

   Expected: `status 0`. The tick puts the progress file of the local `master` in place, with an empty
   `completed` list, and publishes the prices. For `status 3`, follow *Files of the other profile*
   (*3. Operate*), and do this step again. For any other status, leave syncing paused, and use the exit-status table.
6. Resume syncing. When you came here from another procedure, go back to it instead.

**Restore a sync file.** `<path>` is the bad file.

1. Run the *Pause syncing* block. Then look for a half-done rebase:

   ```sh
   cd <repo-dir>
   ls -d .git/rebase-merge .git/rebase-apply 2>/dev/null
   ```

   Expected: nothing. If it prints a line, git compares with the wrong commit. Then first do *Check the pause
   times* and *Copy the sync files aside*, and tick. The tick ends the rebase and restores the bad file:

   ```sh
   COREPACK_ENABLE_DOWNLOAD_PROMPT=0 bash <repo-dir>/ops/pi/tick.sh <repo-dir>; echo "status $?"
   ```

   - `status 0`: check the files again (*Truncated `dataset.json`*). If none is bad, do step 10, and
     this procedure is done. If one is still bad, go on with step 2.
   - `status 2` that names a progress file: follow *Unreadable progress file in a half-done rebase*. Then do
     this step again.
   - `status 3` that names files of the other profile: follow *Files of the other profile* (*3. Operate*).
     Then do this step again.
   - `status 4`: follow *Rebase conflict*, but do not resume syncing there. Then do this step again.
   - Any other status: leave syncing paused, and follow *A tick that needs a person*.

   If the first command printed nothing, but one of these procedures sent you back here, tick and read the
   status in the same way.
2. Do *Check the pause times*, and then *Copy the sync files aside*. The restore replaces all three files of
   the profile. When only one is bad, the copy is the only place that keeps the unpublished data of the
   other two.
3. Ask git if it has a copy:

   ```sh
   cd <repo-dir>
   git ls-files -- <path>
   ```

   Expected: the path. If the command prints nothing, stop here and follow *Untracked sync file*.
4. Ask git if the bad file is committed:

   ```sh
   git status --short -- <path>
   ```

   - A line with the path: the bad file is not committed. Do step 5, and omit steps 6 and 7.
   - Nothing: a tick committed it. Omit step 5, and do step 6.
5. Restore the three sync files of that profile together, so that the progress matches the prices:

   ```sh
   git ls-files -z -- <sync-dir>/dataset.json <sync-dir>/sync-progress.json <sync-dir>/sync-report.json | xargs -0 -r git checkout --
   ```

   Expected: `git status --short` lists no tracked sync file of that profile. Go to step 8.
6. Find the last good commit. List the commits of the file, newest first:

   ```sh
   git log -5 --format='%h %cd' -- <path>
   ```

   Then test them from the second line down, until one prints `GOOD`. That one is `<good-commit>`:

   ```sh
   git show <commit>:<path> | node -e "JSON.parse(require('node:fs').readFileSync(0, 'utf8')); console.log('GOOD')"
   ```
7. Restore the three sync files of that profile from `<good-commit>`. The place depends on the profile:
   - The bad file belongs to the active profile. On the Pi:

     ```sh
     git checkout <good-commit> -- <sync-dir>/dataset.json <sync-dir>/sync-progress.json <sync-dir>/sync-report.json
     ```

   - The bad file belongs to the other profile. Do *Damaged file of the other profile* instead of this
     step. Then go on with step 8.
8. On the Pi, tick:

   ```sh
   COREPACK_ENABLE_DOWNLOAD_PROMPT=0 bash <repo-dir>/ops/pi/tick.sh <repo-dir>; echo "status $?"
   ```

   Expected: `status 0`. The tick publishes the restore of the active profile, or pulls the restore of
   the PC. For any other status, leave syncing paused, and use the exit-status table.
9. Check the file again (*Truncated `dataset.json`*, or `pnpm sync:auth-status`). Expected: it is good.
10. Resume syncing. When you came here from another procedure, go back to it instead.

**Damaged file of the other profile.** A tick committed a damaged sync file, and then the profile was
switched. The Pi cannot restore the file, because its tick refuses the change as drift. So restore it on the
PC.

To find the file, use one of these:

- The deploy gate names it: read the failed `pnpm check` step of the `deploy.yml` run. The gate reads
  all six sync files. A damaged one stops the deploy of the page for both profiles, whichever is active.
- The check block of *Truncated `dataset.json`* prints `BAD:` and the path. It reads all six files.

`<path>` is the damaged file, and `<sync-dir>` is the directory of its profile.

1. On the Pi, run the *Pause syncing* block, and do *Check the pause times* and *Copy the sync files aside*.
   An older progress file can lack a pause.
2. On the PC, start with a clean `master` in the repository root, in Git Bash:

   ```sh
   git status --short
   git pull --rebase
   git log --oneline origin/master..master
   ```

   Expected: the first command prints nothing. If it lists only sync files of that profile, an earlier run of
   this procedure stopped: run the undo command of step 5, and do this step again. The last command lists the
   commits that a push would publish. Expected: nothing, or only `chore(data): restore the sync files` from an
   earlier run. For any other commit, stop: publish it or move it to a branch first, or ask the agent.
3. On the PC, do *Copy the sync files aside*, with the repository root of the PC as `<repo-dir>`. Go on only
   after `COPIED to`.
4. Find a good commit. List the commits of the file, newest first:

   ```sh
   git log -20 --format='%h %cd' -- <path>
   ```

   Then test them from the first line down, until one prints `GOOD`. That one is `<good-commit>`:

   ```sh
   git show <commit>:<path> | node -e "JSON.parse(require('node:fs').readFileSync(0, 'utf8')); console.log('GOOD')"
   ```

   If none prints `GOOD`, list more commits with a larger number than `-20`. Do step 6 only when no commit
   of the file is good.
5. Set the three sync files of that profile to `<good-commit>`, so that the progress matches the prices.
   Then run the data gate before you commit:

   ```sh
   for file in <sync-dir>/dataset.json <sync-dir>/sync-progress.json <sync-dir>/sync-report.json; do
     if git cat-file -e "<good-commit>:$file" 2>/dev/null; then
       git checkout <good-commit> -- "$file"
     else
       git rm -q -f --ignore-unmatch -- "$file"
     fi
   done
   pnpm test:data
   ```

   - The gate passes, and `git status --short` lists files: do step 7.
   - The gate passes, and `git status --short` prints nothing: your `master` is good. Make sure that the remote
     has it too:

     ```sh
     git push origin master
     ```

     If git refuses the push, run `git pull --rebase`, and push again. If it pushed a commit, an earlier run of
     this procedure stopped before its push: do step 8. If it prints `Everything up-to-date`, the damage is only
     on the Pi. Then, on the Pi, do step 7 of *Files of the other profile* (*3. Operate*), run *Tick by hand* to
     status 0, and resume syncing.
   - The gate names one of the three files: do step 4 again from the next older commit, and then this step. When
     no commit is good, do step 6.
   - The gate fails for another reason: commit nothing, undo the change, leave syncing paused, and ask the
     owner. This undoes it:

     ```sh
     git restore --source=HEAD --staged --worktree -- <sync-dir>
     ```
6. Only when no commit is good, and only for `rare-jewels`: remove the three files. The gate accepts their
   absence, and the next sync of that profile starts from nothing. The copy of step 3 stays:

   ```sh
   git rm -f --ignore-unmatch -- data/rare-jewels/dataset.json data/rare-jewels/sync-progress.json data/rare-jewels/sync-report.json
   pnpm test:data
   ```

   Expected: the gate passes. The gate needs `data/dataset.json`, so for `crafting-bases` remove nothing:
   undo the change as in step 5, leave syncing paused, and ask the owner.
7. Commit and push:

   ```sh
   git commit -m 'chore(data): restore the sync files'
   git push
   ```

   Expected: the push ends with no error. If the remote has a newer commit, git refuses the push. Then run
   `git pull --rebase` and `git push`.
8. When you came here from *Restore a sync file*, go on with its step 8. Otherwise run *Tick by hand* on the
   Pi. Expected: status 0. The tick pulls the restore. Then resume syncing.

**A tick that needs a person.** A tick exits with a status that no other part explains, and the next tick
does the same. Examples are a rebase of another branch, a `git am`, a branch `master` that git cannot read, a
stale `.git/refs/heads/master.lock`, an empty `.git/index`, and untracked files that the remote also has.

1. Run the *Pause syncing* block.
2. Do *Copy the sync files aside*. If it fails, change nothing.
3. Leave syncing paused, change nothing in `.git`, and ask the agent. Give it the output of the tick
   (`journalctl -u poe-sync-tick -n 50`) and of `git -C <repo-dir> status`.

**Untracked sync file.** Before the first tick of a profile, git has no copy of its sync files. Then move
the three files aside. The next sync of that profile starts from nothing.

1. Run the *Pause syncing* block.
2. Do *Check the pause times*, because the move takes the pause away.
3. Move the files out of the checkout. Do not delete them, because the other two can be good:

   ```sh
   (
     set -eu
     cd <repo-dir>
     aside=$(mktemp -d "$HOME/poe-sync-aside-XXXXXX")
     for file in <sync-dir>/dataset.json <sync-dir>/sync-progress.json <sync-dir>/sync-report.json; do
       if [ -e "$file" ]; then mv "$file" "$aside/"; fi
     done
     echo "MOVED to $aside"
   )
   ```

   Expected: the last line starts with `MOVED to`.
4. Resume syncing. When you came here from another procedure, go back to it instead.

**Revert of PR #336.** Do not revert the search for at least three modifiers yourself. Ask the agent, and give it
this paragraph. A plain revert stops each deploy of the page, of both modes, because the old
`packages/sync/src/rare-jewels/published.data.test.ts` refuses the keys with `rare-jewel-min3`. The report keeps such
a key with no end, so the check does not recover by itself.

1. The agent reverts later changes of the same files first, and then the merge. It keeps the present version of that
   one test, which accepts both key starts.
2. It leaves `data/rare-jewels/` alone. Deleted files lose the trade pauses, and edited files make the pull of the
   next tick stop. The old code ignores the new keys, keeps the pauses and starts its pass again.
3. `pnpm check` is green before the push to `master`.

**Leftovers.** The next tick removes a stale `.git/index.lock`, a stale `.git/HEAD.lock` and a stale
`data/currencies.json.tmp`. It also ends a half-done rebase and keeps what sync wrote since (*What a tick
does* in *3. Operate*). No step is necessary when the next tick exits with status 0. For another
status, use the exit-status table (*3. Operate*). When it gives no procedure, follow *A tick that needs a
person*. A `<file>.tmp` beside a sync file is what a cut write leaves. Git ignores it, and the next write
replaces it.

**Dead SD card.** Flash a new card and run this runbook again. The `dataset.json` and
`sync-progress.json` of each profile are in git, so the loss is at most the data since the last tick.
The active profile is not in git. Before you install the units, do step 14 of *1. Provision*.

## 5. First-run checklist

Do these checks on the first provisioned Pi, and write the results in the pull request or issue
that records the run.

- [ ] `pnpm install --prod --frozen-lockfile` is enough: `poe-sync` runs, and the journal shows
      `, 1 completed` lines with no module-not-found error.
- [ ] A stop is graceful: `sudo systemctl stop poe-sync` logs `pnpm sync: stopped`, and
      `systemctl status poe-sync` shows `status=0/SUCCESS`, not a signal.
- [ ] With the PC off, a push from the Pi deploys a fresh `dataset.json` to Pages within one tick:
      the commit `chore(data): sync dataset` is on `master`, and the `deploy.yml` run for it passes.
- [ ] The drift guard aborts: `touch <repo-dir>/stray.txt`, run a tick, see status 3 and the path
      `stray.txt` in `journalctl -u poe-sync-tick`, see no new commit, then remove the file.
- [ ] No force-push: the only `git push` in `tick.sh` has no force flag, and the
      *Activity* page of the GitHub repository, filtered to force pushes, lists none.
- [ ] The service survives a reboot: `sudo reboot`, then `systemctl status poe-sync` is active and
      `systemctl list-timers` shows the next tick.
- [ ] The service survives a power cut: pull the power during an entry, restore it, and check that
      `poe-sync` is active and the next tick pushes. Also, either the JSON check of `dataset.json`
      passes, or it fails and the *Truncated `dataset.json`* recovery was done and recorded.
- [ ] The tick refreshes the rates: after a tick, `journalctl -u poe-sync-tick` shows
      `currencies:refresh: wrote`, no `tick: WARNING:` line and no `currencies:refresh: warning:`
      line (a partial refresh prints the latter and still exits 0). One warning is allowed: `mirror: …; no entry
      added`, when the source has no Mirror price. The tick commit on `master`
      holds `data/currencies.json` with a fresh `asOf`, and `pnpm currencies:refresh` ran on the
      `--prod` install with no module-not-found error.
- [ ] `MemoryMax` has an effect: `cat /sys/fs/cgroup/system.slice/poe-sync.service/memory.max`
      prints `734003200`, not `max` and not an error.
