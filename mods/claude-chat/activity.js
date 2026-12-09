const VERBS = [
  [/^Read$/, "Reading", "Read"],
  [/^(Grep|Glob)$/, "Searching", "Searched"],
  [/^(Edit|MultiEdit|Write|NotebookEdit)$/, "Editing", "Edited"],
  [/^(Bash|BashOutput)$/, "Running", "Ran"],
  [/^WebFetch$/, "Fetching", "Fetched"],
  [/^WebSearch$/, "Searching the web", "Searched the web"],
  [/^(Task|Agent)$/, "Running an agent", "Started an agent"],
  [/^Skill$/, "Using skill", "Used skill"],
];
const PATH_TOOLS = /^(Read|Edit|MultiEdit|Write|NotebookEdit)$/;
const MINUTE = 60_000;

function verbOf(name, done) {
  if (name.startsWith("mcp__")) return `${done ? "Used" : "Using"} ${name.split("__")[1]}`;
  const verbs = VERBS.find(([re]) => re.test(name));
  return verbs ? verbs[done ? 2 : 1] : `${done ? "Used" : "Using"} ${name}`;
}

function targetOf({ name, summary }) {
  const target = summary.includes(": ") ? summary.slice(summary.indexOf(": ") + 2) : "";
  return PATH_TOOLS.test(name) ? target.split("/").filter(Boolean).at(-1) ?? "" : target;
}

/** What Claude does right now, from the newest row: a running tool, the tool it just finished while it thinks, writing, or thinking. */
export function activity(rows) {
  const last = rows.at(-1);
  if (last?.kind === "tool") return { verb: verbOf(last.name, Boolean(last.result)), target: targetOf(last), thinking: Boolean(last.result) };
  if (last?.kind === "assistant") return { verb: "Writing", target: "", thinking: false };
  return { verb: "Thinking", target: "", thinking: false };
}

/** How long Claude has worked, in whole minutes: "<1m", "4m", "1h 5m". */
export function elapsed(since, now) {
  const minutes = Math.floor((now - since) / MINUTE);
  if (minutes < 1) return "<1m";
  return minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}
