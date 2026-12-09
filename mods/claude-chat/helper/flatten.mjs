// `@import url(...)` whose address may itself hold `;`, as Google Fonts addresses do.
const IMPORT = /^[ \t]*@import\s+url\([^)]*\)[^;\n]*;?[ \t]*\n?/gm;
// A CSS custom property declaration: `--name: value`, up to `;` or the end of a style attribute.
const DECLARATION = /(--[\w-]+)\s*:\s*([^;"]+);?/g;
const MAX_DEPTH = 20;
// Only CSS is rewritten: <style> blocks and attribute values, never a label's text.
const STYLE_BLOCK = /<style>([\s\S]*?)<\/style>/g;
const ATTRIBUTE = /="([^"]*)"/g;

function splitTop(text) {
  const parts = [];
  let depth = 0, start = 0;
  [...text].forEach((ch, i) => {
    if (ch === "(") depth += 1;
    if (ch === ")") depth -= 1;
    if (ch === "," && depth === 0) { parts.push(text.slice(start, i)); start = i + 1; }
  });
  return [...parts, text.slice(start)].map((p) => p.trim());
}

function rgb(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : null;
}

function mix(parts, defs, depth) {
  const [a, b] = parts.slice(1).map((p) => /^(.*?)(?:\s+([\d.]+)%)?$/.exec(p));
  const [ca, cb] = [rgb(resolve(a[1], defs, depth)), rgb(resolve(b[1], defs, depth))];
  if (!ca || !cb) return "none";
  const share = a[2] ? a[2] / 100 : b[2] ? 1 - b[2] / 100 : 0.5;
  return "#" + ca.map((x, i) => Math.round(x * share + cb[i] * (1 - share)).toString(16).padStart(2, "0")).join("");
}

function resolve(expr, defs, depth = 0) {
  const text = expr.trim();
  if (depth > MAX_DEPTH) return "none";
  if (text.startsWith("color-mix(")) return mix(splitTop(text.slice(10, -1)), defs, depth + 1);
  if (!text.startsWith("var(")) return text;
  const [name, fallback] = splitTop(text.slice(4, -1));
  if (defs.has(name)) return resolve(defs.get(name), defs, depth + 1);
  return fallback === undefined ? "none" : resolve(fallback, defs, depth + 1);
}

function closing(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i += 1) {
    if (text[i] === "(") depth += 1;
    if (text[i] === ")" && --depth === 0) return i;
  }
  return text.length - 1;
}

function resolveAll(text, defs) {
  let out = text;
  for (let at = out.search(/var\(|color-mix\(/); at >= 0; at = out.search(/var\(|color-mix\(/)) {
    const end = closing(out, out.indexOf("(", at));
    out = out.slice(0, at) + resolve(out.slice(at, end + 1), defs) + out.slice(end + 1);
  }
  return out;
}

/** The SVG with every CSS variable and color-mix() worked out to a plain color, and no font @import. */
export function flattenSvg(svg) {
  const defs = new Map([...svg.matchAll(DECLARATION)].map((m) => [m[1], m[2].trim()]));
  const css = (text) => resolveAll(text.replace(IMPORT, "").replace(DECLARATION, ""), defs);
  return svg.replace(STYLE_BLOCK, (_m, body) => `<style>${css(body)}</style>`).replace(ATTRIBUTE, (_m, value) => `="${css(value)}"`);
}
