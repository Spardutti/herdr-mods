import { div, image } from "gpui-kit";
import { h_flex, v_flex, Textarea, TextareaState } from "gpui-base";
import { MONO } from "./rows.js";
import { PROSE } from "./look.js";
import { fileName } from "./images.js";
import { SLASH_ACTIONS, SLASH_CONTEXT } from "./slash.js";
import { pasteImage } from "./attach.js";

const INPUT_ROWS = [1, 8];

/** The chat's message box: grows to 8 rows, resets the / menu as you type, takes a pasted image. */
export function newInput(chat) {
  const input = TextareaState.new({ placeholder: "Message Claude · Enter sends, Shift+Enter adds a line" });
  input.set_auto_grow(...INPUT_ROWS);
  input.on("change", (_e, cx) => { chat.slash.at = 0; cx.notify(); });
  input.on("paste_other", (_e, cx) => { cx.spawn(async (cx) => pasteImage(chat, cx)); });
  return input;
}

const SEND_ACTION = "claude_chat_send";
const STOP_ACTION = "claude_chat_stop";
const RECALL_ACTIONS = { up: "claude_chat_recall_up", down: "claude_chat_recall_down" };
const COMPOSER = "ClaudeChatComposer";
const RECALL = "ClaudeChatRecall";

/** Enter sends and Esc stops Claude; ↑ ↓ recall your messages while the input is empty or holds a recalled one. */
export const COMPOSER_KEYS = [COMPOSER, RECALL].flatMap((context) => [
  { keystroke: "enter", action: SEND_ACTION, context: `${context} > Input` },
  { keystroke: "escape", action: STOP_ACTION, context: `${context} > Input` },
]).concat([
  { keystroke: "up", action: RECALL_ACTIONS.up, context: `${RECALL} > Input` },
  { keystroke: "down", action: RECALL_ACTIONS.down, context: `${RECALL} > Input` },
]);

export function button(id, label, { primary, onClick, t }) {
  return div().id(id).px(12).py(5).rounded(6).border_1().cursor_pointer().text_size(13)
    .border_color(primary ? t.accent : t.border).bg(primary ? t.accent : t.raised)
    .text_color(primary ? t.accent_foreground : t.foreground).when(primary, (el) => el.font_semibold())
    .hover((s) => s.opacity(0.85)).on_click(onClick).child(label);
}

/** A permission question above the input: what Claude wants to run, then Allow once, Always allow and Deny. */
export function askCard(ask, t, onAnswer) {
  const choices = [["allow", "Allow once", true], ...(ask.canAlways ? [["always", "Always allow", false]] : []), ["deny", "Deny", false]];
  return h_flex().id(`ask-${ask.id}`).w_full().gap(14).px(14).py(12).items_center().rounded(10).border_1().border_color(t.ansi3).bg(t.background)
    .child(v_flex().flex_1().min_w(0)
      .child(div().text_size(12).text_color(t.dim).child(`Claude wants to use ${ask.tool}`))
      .child(div().truncate().font_family(MONO).text_size(14).text_color(t.foreground).child(ask.summary)))
    .children(choices.map(([choice, label, primary]) => button(`${choice}-${ask.id}`, label, { primary, onClick: () => onAnswer(ask.id, choice), t })));
}

function meter(fraction, t) {
  return div().w(36).h(4).rounded(2).bg(t.raised).child(div().h_full().rounded(2).bg(fraction > 0.8 ? t.ansi3 : t.dim).w(Math.round(36 * Math.min(fraction, 1))));
}

function statusBar(items, t) {
  return h_flex().w_full().gap(14).pt(8).items_center().flex_wrap().border_t_1().border_color(t.border).font_family(MONO).text_size(12).text_color(t.dim)
    .children(items.map((i) => h_flex().gap(6).items_center()
      .child(i.text)
      .when(i.key === "ctx", (el) => el.child(meter(i.fraction, t)))))
    .child(div().flex_1())
    .child(div().text_color(t.ansi3).child("⏵⏵ auto mode"));
}

function contextOf(slash, recall) {
  if (slash.open) return SLASH_CONTEXT;
  return recall.ready ? RECALL : COMPOSER;
}

function imageChip(path, images, t) {
  const src = images.preview(path);
  return h_flex().id(`img-${path}`).gap(8).px(8).py(4).rounded(6).bg(t.raised).items_center().font_family(MONO).text_size(12).text_color(t.muted)
    .child(src ? image(src).w(48).h(36).rounded(4) : div().child("🖼"))
    .child(div().max_w(220).truncate().child(fileName(path)))
    .child(div().id(`img-x-${path}`).cursor_pointer().text_color(t.dim).hover((s) => s.text_color(t.foreground)).on_click((_e, cx) => images.remove(path, cx)).child("✕"));
}

/** The message box: attached images, the input, then the status line inside the same frame. Keys go to `slash.key` while the menu is open. */
export function composerBox({ input, send, stop, slash, recall, images }, items, t) {
  const box = v_flex().w_full().gap(4).px(16).pt(12).pb(8).rounded(12).border_1().border_color(t.border).bg(t.surface)
    .key_context(contextOf(slash, recall)).on_action(SEND_ACTION, (_e, cx) => send(cx)).on_action(STOP_ACTION, () => stop())
    .on_action(RECALL_ACTIONS.up, (_e, cx) => recall.key("up", cx)).on_action(RECALL_ACTIONS.down, (_e, cx) => recall.key("down", cx));
  return Object.entries(SLASH_ACTIONS).reduce((el, [key, name]) => el.on_action(name, (_e, cx) => slash.key(key, cx)), box)
    .when(images.paths.length > 0, (el) => el.child(h_flex().w_full().gap(6).flex_wrap().pb(4).children(images.paths.map((p) => imageChip(p, images, t)))))
    .child(Textarea.new(input).w_full().font_family(PROSE.font).text_size(PROSE.size))
    .child(statusBar(items, t));
}
