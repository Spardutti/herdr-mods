const MODEL = /^claude-(opus|sonnet|haiku|fable)-(\d+)-(\d+)/;

/** "claude-opus-5-5" as "Opus 5.5"; an unknown id as it is. */
export function modelName(id) {
  const m = MODEL.exec(id ?? "");
  if (!m) return id ?? null;
  return `${m[1][0].toUpperCase()}${m[1].slice(1)} ${m[2]}.${m[3]}`;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const percent = (fraction) => `${Math.round(fraction * 100)}%`;

function resets(epochSeconds) {
  if (!epochSeconds) return "";
  const d = new Date(epochSeconds * 1000);
  const day = DAYS[d.getDay()];
  return ` (↻ ${day} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")})`;
}

/** The status line's items, in order, leaving out what is not known yet. */
export function statusItems(meta, branch) {
  const items = [];
  const model = modelName(meta.model);
  if (model) items.push({ key: "model", text: model });
  if (meta.ctxTokens && meta.ctxWindow) items.push({ key: "ctx", text: `ctx: ${percent(meta.ctxTokens / meta.ctxWindow)}`, fraction: meta.ctxTokens / meta.ctxWindow });
  if (branch) items.push({ key: "branch", text: branch });
  if (Number.isFinite(meta.week)) items.push({ key: "week", text: `week: ${percent(meta.week)}${resets(meta.weekResets)}` });
  return items;
}
