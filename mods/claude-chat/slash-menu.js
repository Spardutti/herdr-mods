import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { MONO } from "./rows.js";

function row(command, active, { onPick, t }) {
  return h_flex().id(`slash-${command.name}`).w_full().gap(12).px(12).py(6).items_center().rounded(6).cursor_pointer()
    .when(active, (el) => el.bg(t.hover)).hover((s) => s.bg(t.hover))
    .on_click((_e, cx) => onPick(command.name, cx))
    .child(div().flex_none().font_family(MONO).text_size(13.5).text_color(active ? t.accent : t.foreground).child(`/${command.name}`))
    .child(div().flex_1().min_w(0).truncate().text_size(12.5).text_color(t.dim).child(command.description));
}

/** The command list above the input: `/name` and one line of its description, the highlighted row marked. */
export function slashMenu({ matches, at, onPick }, t) {
  return v_flex().id("slash-menu").w_full().p(4).gap(1).rounded(10).border_1().border_color(t.border).bg(t.background)
    .children(matches.map((command, i) => row(command, i === at, { onPick, t })));
}
