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

const isText = (r) => r.kind === "assistant" && Boolean(r.text);

/** Claude's newest reply: all its text after the message it answered, paragraphs apart; a message not yet answered is skipped. */
export function lastReply(rows) {
  const end = rows.findLastIndex(isText) + 1;
  const start = rows.slice(0, end).findLastIndex((r) => r.kind === "user") + 1;
  return rows.slice(start, end).filter(isText).map((r) => r.text).join("\n\n");
}

/** Copies the last reply and clears the input; says so when there is none. */
export function copyReply(chat, cx) {
  const text = lastReply(chat.state.rows);
  chat.input.set_value("");
  chat.state = { ...chat.state, error: text ? null : NOTHING_TO_COPY };
  if (text) return chat.copy(text, cx);
  cx.notify();
}
