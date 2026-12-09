import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { MONO } from "./look.js";
import { outputTail } from "./bang.js";

const LABEL = { running: "Running…", done: "Run again", failed: "Run again" };

function button(id, label, { onClick, primary, t }) {
  return div().id(id).flex_none().px(12).py(4).rounded(6).cursor_pointer().text_size(12.5).font_semibold()
    .bg(primary ? t.accent : t.raised).text_color(primary ? t.accent_foreground : t.foreground)
    .hover((s) => s.opacity(0.85)).on_click(onClick).child(label);
}

function result(run, { key, ui }) {
  const { t } = ui;
  const ok = run.status === "done";
  return v_flex().w_full().gap(6)
    .child(h_flex().gap(10).items_center().font_family(MONO).text_size(12.5)
      .child(div().text_color(ok ? t.dim : t.blocked).child(`${ok ? "✓" : "✕"} exit ${run.code} · sent to Claude`)))
    .when(Boolean(run.output), (el) => el.child(div().w_full().px(10).py(8).rounded(6).bg(t.background)
      .font_family(MONO).text_size(12.5).text_color(t.dim).child(outputTail(run.output))));
}

function terminalLine(run, { key, ui }) {
  const { t } = ui;
  const waiting = run.status === "terminal";
  return h_flex().w_full().gap(10).items_center().font_family(MONO).text_size(12.5).text_color(t.dim)
    .child(div().flex_1().child(waiting ? "Running in a terminal tab. Press Done when you finish there." : run.status === "reading" ? "Reading the terminal…" : "Terminal sent to Claude and closed."))
    .when(waiting, (el) => el.child(button(`done-${key}`, "Done", { onClick: (_e, cx) => ui.finishTerminal(key, cx), primary: true, t })));
}

const IN_TERMINAL = new Set(["terminal", "reading", "sent"]);

function skippedLine(key, command, t) {
  return div().id(`run-${key}`).w_full().px(14).font_family(MONO).text_size(13).text_color(t.dim).child(`$ ${command} · skipped`);
}

/** A `! command` from Claude: the command, Run, In terminal and Skip, and what came of it. */
export function runCard({ key, command }, ui) {
  const { t } = ui;
  const run = ui.runs.get(key);
  if (run?.status === "skipped") return skippedLine(key, command, t);
  return v_flex().id(`run-${key}`).w_full().gap(8).px(14).py(10).rounded(8).border_1().border_color(t.border).bg(t.surface)
    .child(h_flex().w_full().gap(10).items_center()
      .child(div().flex_none().font_family(MONO).text_size(13).text_color(t.ansi3).child("$"))
      .child(div().flex_1().min_w(0).font_family(MONO).text_size(13).text_color(t.foreground).child(command))
      .when(!run, (el) => el.child(button(`skipbtn-${key}`, "Skip", { onClick: (_e, cx) => ui.skipRun(key, command, cx), t })))
      .when(!run, (el) => el.child(button(`termbtn-${key}`, "In terminal", { onClick: (_e, cx) => ui.runInTerminal(key, command, cx), t })))
      .when(!IN_TERMINAL.has(run?.status), (el) => el.child(button(`runbtn-${key}`, run ? LABEL[run.status] : "Run", { onClick: (_e, cx) => ui.runCommand(key, command, cx), primary: !run, t }))))
    .when(IN_TERMINAL.has(run?.status), (el) => el.child(terminalLine(run, { key, ui })))
    .when(run?.status === "done" || run?.status === "failed", (el) => el.child(result(run, { key, ui })));
}
