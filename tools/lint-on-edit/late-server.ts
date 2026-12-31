const SERVER_IS_LATE = 'eslint_d: Failed to start daemon';
const RETRIES = 3;
const PAUSE_MS = 2000;

/** eslint_d waits 2 s for its server, which can need longer on a busy computer. The next call then finds it. */
export async function askLateServer<Result extends { readonly stderr: string }>(lint: () => Promise<Result>, pauseMs = PAUSE_MS): Promise<Result> {
  let result = await lint();
  for (let retry = 0; retry < RETRIES && result.stderr.includes(SERVER_IS_LATE); retry += 1) {
    // eslint-disable-next-line no-await-in-loop -- each call must wait for the one before it.
    await new Promise((done) => {
      setTimeout(done, pauseMs);
    });
    // eslint-disable-next-line no-await-in-loop -- as above.
    result = await lint();
  }
  return result;
}
