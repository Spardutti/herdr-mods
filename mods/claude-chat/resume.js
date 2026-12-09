export const RESUME_COMMAND = Object.freeze({ name: "resume", description: "Pick an earlier chat in this folder and continue it", hint: "" });

const MINUTE = 60_000;
const UNITS = [["d", 24 * 60 * MINUTE], ["h", 60 * MINUTE], ["m", MINUTE]];

/** Claude's commands with ours first; Claude's own `resume`, if it ever lists one, is dropped. */
export function withResume(commands) {
  return [RESUME_COMMAND, ...commands.filter((c) => c.name !== RESUME_COMMAND.name)];
}

/** Whether Enter on this text opens the chat picker instead of sending. */
export function asksResume(text) {
  return text.trim() === `/${RESUME_COMMAND.name}`;
}

/** How long ago `at` was, short: "now", "5m", "3h", "2d". */
export function ago(at, now) {
  const unit = UNITS.find(([, ms]) => now - at >= ms);
  return unit ? `${Math.floor((now - at) / unit[1])}${unit[0]}` : "now";
}

/** The first row to show so the highlighted row `at` stays inside `rows` visible ones. */
export function firstShown(at, rows) {
  return Math.max(0, at - rows + 1);
}
