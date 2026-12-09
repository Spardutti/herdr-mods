export const SHARED_PREFIX = "claude-chat.";
const TITLE_MAX = 60;

/** The board status for a chat: blocked when an ask is open, working while busy, done when it finished unseen, else idle. */
export function chatStatus(state, unseen = false) {
  if (state.asks.length) return "blocked";
  if (state.busy) return "working";
  return unseen ? "done" : "idle";
}

/** The value a chat shares for the board: status, title (first user message), folder and machine. */
export function sharedEntry(state, where, unseen = false) {
  const first = state.rows.find((r) => r.kind === "user")?.text ?? "";
  const title = first.split("\n")[0].slice(0, TITLE_MAX);
  return { status: chatStatus(state, unseen), title, folder: where.folder, machine: where.machine };
}
