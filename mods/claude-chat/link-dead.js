export const SILENCE_MS = 25_000;
const DEAD_PHASES = new Set(["gone", "failed"]);

/** Whether the chat must reconnect: its link ended, never opened, or stayed silent past the helper's heartbeat. */
export function linkDead({ phase, heard }, now) {
  return DEAD_PHASES.has(phase) || (phase === "ready" && now - heard > SILENCE_MS);
}
