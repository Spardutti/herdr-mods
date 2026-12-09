import { div, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { MONO } from "./look.js";
import { fileName } from "./images.js";

const THUMB = { w: 120, h: 90 };

function thumb(path, ui) {
  const { t } = ui;
  const src = ui.preview(path);
  return div().id(`pv-${path}`).w(THUMB.w).h(THUMB.h).flex_none().rounded(6).overflow_hidden().border_1().border_color(t.border).bg(t.surface)
    .cursor_pointer().hover((s) => s.border_color(t.ansi3)).on_click((_e, cx) => ui.openPath(path, cx))
    .child(src ? image(src).w(THUMB.w).h(THUMB.h) : div().p(6).font_family(MONO).text_size(11).text_color(t.dim).child(fileName(path)));
}

/** Small previews of images; a click opens the full image. */
export function previewRow(paths, ui) {
  return h_flex().w_full().gap(8).flex_wrap().children(paths.map((path) => thumb(path, ui)));
}
