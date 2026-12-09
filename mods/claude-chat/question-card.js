import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { button } from "./composer.js";
import { answersOf, togglePick } from "./question-picks.js";

function optionButton(option, { on, onClick, t }) {
  return v_flex().id(`opt-${option.label}`).px(12).py(8).rounded(8).border_1().cursor_pointer().gap(2)
    .border_color(on ? t.accent : t.border).bg(on ? t.raised : t.surface).hover((s) => s.opacity(0.85)).on_click(onClick)
    .child(div().text_size(14).font_semibold().text_color(on ? t.accent : t.foreground).child(option.label))
    .when(Boolean(option.description), (el) => el.child(div().text_size(12.5).text_color(t.dim).child(option.description)));
}

function questionBlock(question, { picked, pick, t }) {
  const chosen = picked[question.question] ?? [];
  return v_flex().w_full().gap(8)
    .child(h_flex().gap(8).items_center()
      .when(Boolean(question.header), (el) => el.child(div().px(6).rounded(4).bg(t.raised).text_size(11.5).text_color(t.dim).child(question.header)))
      .child(div().text_size(15).text_color(t.foreground).child(question.question))
      .when(question.multiSelect, (el) => el.child(div().text_size(12).text_color(t.dim).child("pick any"))))
    .child(h_flex().w_full().gap(8).flex_wrap()
      .children(question.options.map((o) => optionButton(o, { on: chosen.includes(o.label), onClick: (_e, cx) => pick(question, o.label, cx), t }))));
}

/** Claude's questions with their choices; Send passes your picks back, Skip declines. */
export function questionCard(ask, { chat, t }) {
  chat.picks ??= new Map();
  const picked = chat.picks.get(ask.id) ?? {};
  const pick = (question, label, cx) => { chat.picks.set(ask.id, togglePick(picked, question, label)); cx.notify(); };
  const answers = answersOf(ask.questions, picked);
  const send = () => { if (answers) chat.link?.send({ t: "answer", id: ask.id, choice: "allow", answers }); };
  return v_flex().id(`questions-${ask.id}`).w_full().gap(14).px(16).py(14).rounded(10).border_1().border_color(t.accent).bg(t.surface)
    .child(div().text_size(12).text_color(t.dim).child("Claude asks"))
    .children(ask.questions.map((q) => questionBlock(q, { picked, pick, t })))
    .child(h_flex().gap(8)
      .child(button(`send-${ask.id}`, answers ? "Send" : "Pick an answer for each", { primary: Boolean(answers), onClick: send, t }))
      .child(button(`skip-${ask.id}`, "Skip", { onClick: () => chat.answer(ask.id, "deny"), t })));
}
