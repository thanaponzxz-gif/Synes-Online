// Hang guards for QA tools that run under heavylock (lane/loot-rarity, 2026-12-09). Cause: on 2026-12-09 07:45 (UTC+7) a headless Edge
// died with exit code 0xC000026B ("the window station is shutting down") and the job then sat for ~7 h holding the lock (the PC lost power
// at ~14:30). A Playwright page.evaluate has NO timeout of its own, a hung renderer blocks the tool for ever, and nothing else cut the job.
//   withTimeout(promise, ms, what)  one step may not wait longer than ms (rejects with "TIMEOUT <what>")
//   watchdog(ms, label, onFire)     a timer that fires even while the tool awaits a hung promise: runs onFire (write partial results),
//                                   stops the Edge this tool started, then exits the process with code 3
//   JOB_ARG                         an extra Edge switch (ignored by Edge) that marks the browsers of this job: SYNES_QA_JOB if the job
//                                   script sets it, else this process's pid. Pass it in launch args: chromium.launch({ args: [...LAUNCH_ARGS, JOB_ARG] })
//   killOwnBrowsers(marker)         stops (with their children) only the Edge processes whose command line carries the marker, so
//                                   another session's browser is never touched
import { execFileSync } from 'node:child_process';

export const JOB_MARK = process.env.SYNES_QA_JOB || `pid${process.pid}`;
export const JOB_ARG = `--synes-qa-job=${JOB_MARK}`;

export const withTimeout = (p, ms, what) => {
  let t;
  const cut = new Promise((_, rej) => { t = setTimeout(() => rej(new Error(`TIMEOUT ${what} after ${Math.round(ms / 1000)} s`)), ms); });
  return Promise.race([p, cut]).finally(() => clearTimeout(t));
};

export function killOwnBrowsers(mark = JOB_MARK) {
  if (!/^[A-Za-z0-9_.-]{4,}$/.test(mark)) return; // never run with an empty / odd marker: it would match other Edge processes
  try {
    execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-Command',
      `Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like '*--synes-qa-job=${mark}*' } | ForEach-Object { & taskkill /F /T /PID $_.ProcessId | Out-Null }`],
      { timeout: 25_000, stdio: 'ignore', windowsHide: true });
  } catch { /* best effort */ }
}

export function watchdog(ms, label, onFire) {
  const t = setTimeout(() => {
    console.error(`WATCHDOG ${label}: ${Math.round(ms / 60000)} min reached, writing partial results and exiting`);
    try { onFire?.(); } catch (e) { console.error('watchdog onFire failed', e?.message); }
    killOwnBrowsers();
    process.exit(3);
  }, ms);
  return () => clearTimeout(t);
}

/** the first line of an error message (Playwright prints a whole call log) */
export const firstLine = (m) => String(m).split(/\r?\n/)[0];
