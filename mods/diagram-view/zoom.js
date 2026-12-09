export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 6;
export const STEP = 1.25;
const MAX_FIT = 2;

/** The zoom that fits the whole diagram in the box, never above 2. */
export function fitZoom(size, box) {
  return Math.min(box.w / size.w, box.h / size.h, MAX_FIT);
}

/** The view {x, y, zoom} centering the diagram in the box at `zoom`. */
export function centered(size, box, zoom) {
  return { x: (box.w - size.w * zoom) / 2, y: (box.h - size.h * zoom) / 2, zoom };
}

/** The view zoomed by `factor` around `point` (box px), clamped to MIN_ZOOM..MAX_ZOOM, the point staying put. */
export function zoomAt(view, factor, point) {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.zoom * factor));
  const k = zoom / view.zoom;
  return { x: point.x - (point.x - view.x) * k, y: point.y - (point.y - view.y) * k, zoom };
}

/** The view moved by dx, dy box px. */
export function panBy(view, dx, dy) {
  return { x: view.x + dx, y: view.y + dy, zoom: view.zoom };
}
