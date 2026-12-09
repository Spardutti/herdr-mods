import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { MONO } from "./rows.js";
import { MENU_ROWS } from "./slash.js";
import { ago, firstShown } from "./resume.js";

function row(session, active, { now, onPick, t }) {
  return h_flex().id(`resume-${session.id}`).w_full().gap(12).px(12).py(6).items_center().rounded(6).cursor_pointer()
    .when(active, (el) => el.bg(t.hover)).hover((s) => s.bg(t.hover))
    .on_click((_e, cx) => onPick(session.id, cx))
    .child(div().flex_1().min_w(0).truncate().text_size(13.5).text_color(active ? t.accent : t.foreground).child(session.title))
    .child(div().flex_none().font_family(MONO).text_size(12.5).text_color(t.dim).child(ago(session.at, now)));
}

function note(text, t) {
  return div().px(12).py(6).text_size(13).text_color(t.dim).child(text);
}

/** The chat picker above the input: each chat's title and how long ago it changed, the highlighted row marked. */
export function resumeMenu({ sessions, at, now, onPick }, t) {
  const first = firstShown(at, MENU_ROWS);
  const shown = (sessions ?? []).slice(first, first + MENU_ROWS);
  return v_flex().id("resume-menu").w_full().p(4).gap(1).rounded(10).border_1().border_color(t.border).bg(t.background)
    .child(note("Resume a chat · ↑ ↓ to move, Enter to open, Esc to close", t))
    .when(sessions === null, (el) => el.child(note("Loading…", t)))
    .when(sessions?.length === 0, (el) => el.child(note("No earlier chats in this folder.", t)))
    .children(shown.map((session, i) => row(session, first + i === at, { now, onPick, t })));
}
