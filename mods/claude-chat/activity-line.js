import { div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { MONO } from "./rows.js";
import { activity, elapsed } from "./activity.js";

/** The line under Claude's latest text while it works: a pulsing dot, what it does now, for how long, and Stop. */
export function activityLine({ rows, since, now, onStop }, t) {
  const { verb, target, thinking } = activity(rows);
  return h_flex().id("activity").w_full().gap(12).items_center().font_family(MONO).text_size(14).text_color(t.muted)
    .child(div().size(9).rounded(5).bg(t.working).loop("opacity", { from: 0.3, to: 1, period: 2400 }))
    .child(div().flex_none().child(target ? verb : `${verb}…`))
    .when(Boolean(target), (el) => el.child(div().min_w(0).truncate().text_color(t.accent).child(target)))
    .when(thinking, (el) => el.child(div().flex_none().text_color(t.dim).child("· thinking…")))
    .child(div().flex_none().text_color(t.dim).child(elapsed(since, now)))
    .child(div().flex_1())
    .child(div().id("stop").flex_none().px(10).py(2).rounded(6).border_1().border_color(t.border).text_size(12).text_color(t.dim).cursor_pointer()
      .hover((s) => s.text_color(t.foreground).border_color(t.ansi3)).on_click(() => onStop()).child("Stop · Esc"));
}
