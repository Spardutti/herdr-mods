import { WARM } from "./look.js";

export const MAX_DIAGRAM_WIDTH = 860;
export const DIAGRAM_COLORS = Object.freeze({
  bg: WARM.background, fg: WARM.foreground, accent: WARM.accent, muted: WARM.dim, surface: WARM.raised, border: WARM.border,
});

/** An 8-hex FNV-1a hash of the code: the diagram's name in the chat and on disk. */
export function diagramKey(code) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < code.length; i += 1) hash = Math.imul(hash ^ code.charCodeAt(i), 0x01000193) >>> 0;
  return hash.toString(16).padStart(8, "0");
}

/** The size to show a diagram at: its own, shrunk to MAX_DIAGRAM_WIDTH if wider. */
export function fitted(width, height) {
  const scale = Math.min(1, MAX_DIAGRAM_WIDTH / width);
  return { w: Math.round(width * scale), h: Math.round(height * scale) };
}

/** The saved picture ({path, w, h}) for a diagram, else null; the first look on each link asks the helper to draw it. */
export function diagramFor(chat, code) {
  const key = diagramKey(code);
  const known = chat.diagrams?.get(key);
  if (known?.path) return known;
  if (known?.failed || known?.asked === chat.link || chat.phase !== "ready" || !chat.link) return null;
  chat.diagrams ??= new Map();
  chat.diagrams.set(key, { asked: chat.link });
  chat.link.send({ t: "diagram", key, code, colors: DIAGRAM_COLORS });
  return null;
}
