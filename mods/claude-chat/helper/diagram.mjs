import { flattenSvg } from "./flatten.mjs";

const KEY = /^[0-9a-f]{8}$/;
const COLOR = /^#[0-9a-f]{6}$/i;
const COLOR_NAMES = ["bg", "fg", "accent", "muted", "line", "surface", "border"];
export const MAX_CODE = 20_000;

/** Only known color names with #rrggbb values, since they are written into the SVG; null if any is off. */
function safeColors(colors) {
  const picked = COLOR_NAMES.filter((name) => colors?.[name] !== undefined).map((name) => [name, colors[name]]);
  return picked.every(([, value]) => COLOR.test(value)) ? Object.fromEntries(picked) : null;
}

const size = (svg, name) => Number(new RegExp(`<svg[^>]*\\s${name}="([\\d.]+)"`).exec(svg)?.[1] ?? 0);

async function draw(code, colors) {
  const { renderMermaidSVG } = await import("beautiful-mermaid");
  return flattenSvg(renderMermaidSVG(code, { ...colors, transparent: true }));
}

/** Draws a ```mermaid block the chat asked for and tells it the SVG and its size, or that it failed. */
export async function answerDiagram({ key, code, colors }, tell) {
  if (!KEY.test(key ?? "")) return;
  const safe = safeColors(colors);
  const svg = safe && typeof code === "string" && code.length <= MAX_CODE ? await draw(code, safe).catch(() => null) : null;
  tell(svg ? { t: "diagram", key, svg, width: size(svg, "width"), height: size(svg, "height") } : { t: "diagram", key, error: true });
}
