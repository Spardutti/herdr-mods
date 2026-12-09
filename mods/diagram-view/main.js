import { View, div, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { closeOverlay, props, theme } from "herdr";
import { STEP, centered, fitZoom, panBy, zoomAt } from "./zoom.js";

// How much one pixel of Ctrl+scroll zooms; 100 px of wheel is about 22%.
const WHEEL_ZOOM = 0.002;

function button(id, label, onClick) {
  const t = theme();
  return div().id(id).px(10).py(3).rounded(6).border_1().border_color(t.border).text_size(13).text_color(t.foreground)
    .cursor_pointer().hover((s) => s.opacity(0.85)).on_click(onClick).child(label);
}

/** A diagram from a Claude chat, big: drag or scroll to move, Ctrl+scroll, pinch or +/− to zoom, Fit to reset. */
export default class DiagramView extends View {
  init() {
    const p = props() ?? {};
    this.picture = { path: p.path, w: p.w, h: p.h };
    this.box = null;
    this.view = null;
    this.dragFrom = null;
  }

  fit(cx) {
    this.view = centered(this.picture, this.box, fitZoom(this.picture, this.box));
    cx.notify();
  }

  sized(size, cx) {
    this.box = { w: size.width, h: size.height };
    if (!this.view) this.fit(cx);
  }

  zoomBy(factor, point, cx) {
    if (!this.view) return;
    this.view = zoomAt(this.view, factor, point ?? { x: this.box.w / 2, y: this.box.h / 2 });
    cx.notify();
  }

  wheel(e, cx) {
    if (!this.view) return;
    if (e.modifiers.control) return this.zoomBy(Math.exp(e.delta.y * WHEEL_ZOOM), e.local_position, cx);
    this.view = panBy(this.view, e.delta.x, e.delta.y);
    cx.notify();
  }

  drag(e, cx) {
    if (e.pressed_button !== "left" || !this.view) return void (this.dragFrom = null);
    if (this.dragFrom) this.view = panBy(this.view, e.position.x - this.dragFrom.x, e.position.y - this.dragFrom.y);
    this.dragFrom = e.position;
    cx.notify();
  }

  toolbar(t) {
    const zoom = this.view ? `${Math.round(this.view.zoom * 100)}%` : "";
    return h_flex().w_full().gap(8).px(14).py(10).items_center().border_b_1().border_color(t.border)
      .child(button("zoom-out", "−", (_e, cx) => this.zoomBy(1 / STEP, null, cx)))
      .child(div().w(48).text_size(13).text_color(t.muted).text_center().child(zoom))
      .child(button("zoom-in", "+", (_e, cx) => this.zoomBy(STEP, null, cx)))
      .child(button("fit", "Fit", (_e, cx) => this.fit(cx)))
      .child(div().flex_1().text_size(12).text_color(t.dim).text_right().child("Drag or scroll to move · Ctrl+scroll to zoom"))
      .child(button("close", "✕", () => closeOverlay(props().overlay)));
  }

  render() {
    const t = theme();
    const { picture, view } = this;
    return v_flex().size_full().bg(t.background)
      .child(this.toolbar(t))
      .child(div().id("diagram-box").relative().w_full().flex_1().min_h(0).overflow_hidden().cursor_grab()
        .on_size_change((size, cx) => this.sized(size, cx))
        .on_scroll_wheel((e, cx) => this.wheel(e, cx))
        .on_pinch((e, cx) => this.zoomBy(1 + e.delta, e.local_position, cx))
        .on_mouse_move((e, cx) => this.drag(e, cx))
        .when(Boolean(view), (el) => el.child(image(picture.path).absolute().left(view.x).top(view.y).w(picture.w * view.zoom).h(picture.h * view.zoom))));
  }
}
