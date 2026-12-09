import { pickedText } from "./slash.js";
import { RESUME_COMMAND } from "./resume.js";

export const RESUME_WAIT = "Wait for Claude to finish, then resume.";
export const NOT_CONNECTED = "Not connected. Click the chat to reconnect, then resume.";

/** Opens the chat picker and asks the helper for the saved chats; refused while Claude works or asks. */
export function openPicker(chat, cx) {
  chat.input.set_value("");
  if (!chat.link) chat.state = { ...chat.state, error: NOT_CONNECTED };
  else if (chat.state.busy || chat.state.asks.length) chat.state = { ...chat.state, error: RESUME_WAIT };
  else {
    chat.state = { ...chat.state, sessions: null, error: null };
    chat.picking = true;
    chat.picker.at = 0;
    chat.link.send({ t: "sessions" });
  }
  cx.notify();
}

export function closePicker(chat, cx) {
  chat.picking = false;
  chat.input.focus();
  cx.notify();
}

export function pickSession(chat, id, cx) {
  chat.link?.send({ t: "resume", id });
  chat.follow = true;
  closePicker(chat, cx);
}

export function pickCommand(chat, name, cx) {
  if (name === RESUME_COMMAND.name) return openPicker(chat, cx);
  const text = pickedText(name);
  chat.input.set_value(text);
  chat.input.set_selected_range({ start: text.length, end: text.length });
  chat.input.focus();
  cx.notify();
}

function pickerKey(chat, key, cx) {
  const sessions = chat.state.sessions ?? [];
  if (key === "close") return closePicker(chat, cx);
  if (key === "pick") return sessions[chat.picker.at] && pickSession(chat, sessions[chat.picker.at].id, cx);
  chat.picker.move(key === "up" ? -1 : 1, sessions.length);
  cx.notify();
}

/** ↑ ↓ Enter Escape while the `/` menu or the chat picker is open. */
export function menuKey(chat, key, cx) {
  if (chat.picking) return pickerKey(chat, key, cx);
  const picked = chat.menu[chat.slash.at];
  if (key === "pick") return picked && pickCommand(chat, picked.name, cx);
  if (key === "close") chat.slash.close(chat.input.value());
  else chat.slash.move(key === "up" ? -1 : 1, chat.menu.length);
  cx.notify();
}
