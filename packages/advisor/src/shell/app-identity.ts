/** The `userData` folder name under the roaming app-data folder; `main.ts` sets it before ready. */
export const APP_NAME = 'poe-advisor';

/** AD-42's log inside `userData`, and the one rotated copy. */
export const TAP_LOG_FILE = 'taps.jsonl';
export const TAP_LOG_ROTATED_FILE = 'taps.1.jsonl';

/** One line per Local Data check (E04-REQ-07); apart from `taps.jsonl`, which holds tap lines only (AD-42). */
export const REFRESH_LOG_FILE = 'local-data.jsonl';
export const REFRESH_LOG_ROTATED_FILE = 'local-data.1.jsonl';

/** AD-36's last good Local Data set inside `userData`. */
export const LOCAL_DATA_FILE = 'local-data.json';

/** The Advisor's own settings inside `userData`: machine facts only (A-3). */
export const ADVISOR_SETTINGS_FILE = 'advisor-settings.json';
