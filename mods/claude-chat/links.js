// A code span that reads as a path: absolute, home, Windows drive, or relative with a slash; an optional :line is dropped.
const PATH = /^(\/|~\/|[A-Za-z]:\\|\.{0,2}\/?[\w.@-]+\/)[^\s`<>]*?(?::\d+(?::\d+)?)?$/;
const CODE_SPAN = /(?<!`)`([^`\n]+)`(?!`)/g;
const FENCE = /^\s{0,3}(```|~~~)/;
export const PATH_SCHEME = "herdr-path:";

function stripLine(text) {
  return text.replace(/:\d+(?::\d+)?$/, "");
}

/** The absolute path a code span names, resolved against the chat's folder; null when it is not a path. */
export function pathOf(text, folder, home) {
  if (!PATH.test(text) || text.includes("://")) return null;
  const path = stripLine(text);
  if (/^[A-Za-z]:\\/.test(path) || path.startsWith("/")) return path;
  if (path.startsWith("~/")) return `${home}${path.slice(1)}`;
  return `${folder.replace(/\/$/, "")}/${path.replace(/^\.\//, "")}`;
}

/** The block with each code span that names a path made a link to it; code blocks are left alone. */
export function linkPaths(block, { folder, home }) {
  if (FENCE.test(block)) return block;
  return block.replace(CODE_SPAN, (span, text) => {
    const path = pathOf(text, folder, home);
    return path ? `[${span}](<${PATH_SCHEME}${encodeURI(path)}>)` : span;
  });
}

/** What a clicked link opens: a web page, a path on the machine, or nothing. */
// Files Windows runs when opened; a click only shows them in Explorer, since a reply can quote any path.
const RUNS_ON_OPEN = /\.(exe|bat|cmd|com|lnk|ps1|vbs|vbe|js|jse|wsf|wsh|msi|msc|scr|hta|pif|reg|cpl|url)$/i;

export function linkTarget(url) {
  if (/^https?:\/\//i.test(url)) return { kind: "web", url };
  const at = url.indexOf(PATH_SCHEME);
  if (at < 0) return { kind: "none" };
  const path = decodeURI(url.slice(at + PATH_SCHEME.length));
  return { kind: RUNS_ON_OPEN.test(path) ? "reveal" : "path", path };
}

const IMAGE_PATH = /\.(png|jpe?g|gif|webp)$/i;

/** The image files a reply names in code spans, in order, each once; code blocks are skipped. */
export function imagePaths(blocks, { folder, home }) {
  const found = blocks.filter((b) => !FENCE.test(b)).flatMap((b) => [...b.matchAll(CODE_SPAN)].map((m) => pathOf(m[1], folder, home)));
  return [...new Set(found.filter((p) => p && IMAGE_PATH.test(p)))];
}
