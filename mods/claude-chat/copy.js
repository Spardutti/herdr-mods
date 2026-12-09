export const COPY_COMMAND = Object.freeze({ name: "copy", description: "Copy Claude's last reply", hint: "" });
export const NOTHING_TO_COPY = "Nothing to copy yet.";

/** Claude's commands with ours first; Claude's own `copy` can't reach this computer's clipboard, so it's dropped. */
export function withCopy(commands) {
  return [COPY_COMMAND, ...commands.filter((c) => c.name !== COPY_COMMAND.name)];
}

/** Whether Enter on this text copies the last reply instead of sending. */
export function asksCopy(text) {
  return text.trim() === `/${COPY_COMMAND.name}`;
}

/** All of Claude's text since your last message, paragraphs apart. */
export function lastReply(rows) {
  const after = rows.slice(rows.findLastIndex((r) => r.kind === "user") + 1);
  return after.filter((r) => r.kind === "assistant" && r.text).map((r) => r.text).join("\n\n");
}

/** Copies the last reply and clears the input; says so when there is none. */
export function copyReply(chat, cx) {
  const text = lastReply(chat.state.rows);
  chat.input.set_value("");
  if (text) return chat.copy(text, cx);
  chat.state = { ...chat.state, error: NOTHING_TO_COPY };
  cx.notify();
}
