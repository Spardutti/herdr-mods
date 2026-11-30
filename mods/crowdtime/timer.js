export function parseRunning(stdout) {
  try {
    const entry = JSON.parse(stdout);
    return entry?.is_running ? entry : null;
  } catch {
    return null;
  }
}

/** Project and task of the newest entry that has a task, so a "Time off" day is skipped. */
export function lastWork(entries) {
  const e = entries.find((x) => x.project && x.task);
  return e ? { project: e.project, task: e.task } : null;
}

/** A click stops only a timer the button shows; one it doesn't show yet is shown first. */
export function clickAction(shown, live) {
  if (!live) return "start";
  return shown ? "stop" : "show";
}

export function secondsSince(startIso, nowMs) {
  return Math.max(0, Math.floor((nowMs - Date.parse(startIso)) / 1000));
}

export function clock(seconds) {
  const two = (n) => String(n).padStart(2, "0");
  return `${Math.floor(seconds / 3600)}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
}

export function doneSeconds(entries) {
  const hours = entries.filter((e) => !e.is_running).reduce((sum, e) => sum + Number(e.hours), 0);
  return Math.round(hours * 3600);
}

export function daysBefore(nowMs, days) {
  return new Date(nowMs - days * 86400000).toISOString().slice(0, 10);
}
