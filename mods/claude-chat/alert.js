import { chatStatus } from "./status.js";

const ALERTS = {
  blocked: { title: "Claude needs you", level: "warning", sound: "blocked" },
  done: { title: "Claude finished", level: "success", sound: "done" },
};

/** After one event: whether the chat finished unseen, and the alert to raise, if any. History sent again never alerts. */
export function afterEvent({ was, state, unseen, looking }) {
  if (!state.live) return { unseen, alert: null };
  const idle = chatStatus(state) === "idle";
  const nowUnseen = idle && (unseen || (was === "working" && !looking));
  const now = chatStatus(state, nowUnseen);
  return { unseen: nowUnseen, alert: now !== was && !looking ? ALERTS[now] ?? null : null };
}
