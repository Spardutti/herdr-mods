import { createHash } from "node:crypto";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { toEvents } from "./events.mjs";

const NAME_LIMIT = 200;

/** Where Claude Code saves a session: its folder with every non-alphanumeric as "-", cut at 200 with a hash. */
export function transcriptPath(cwd, sessionId, home = homedir()) {
  let real = cwd;
  try { real = realpathSync(cwd); } catch {}
  let name = real.replace(/[^A-Za-z0-9]/g, "-");
  if (name.length > NAME_LIMIT) name = `${name.slice(0, NAME_LIMIT)}-${createHash("sha256").update(real).digest("hex").slice(0, 8)}`;
  return join(process.env.CLAUDE_CONFIG_DIR ?? join(home, ".claude"), "projects", name, `${sessionId}.jsonl`);
}

/** The records of the conversation as it stands: back from the newest record through each parent, oldest first. */
export function activeBranch(records) {
  const byUuid = new Map();
  let leaf = null;
  for (const r of records) {
    if (typeof r?.uuid !== "string" || r.isSidechain) continue;
    byUuid.set(r.uuid, r);
    if (r.type === "user" || r.type === "assistant") leaf = r;
  }
  const chain = [];
  for (let r = leaf; r && !chain.includes(r); r = byUuid.get(r.parentUuid ?? r.logicalParentUuid) ?? null) chain.push(r);
  return chain.reverse();
}

/** What you typed in a user record, or null for tool results, commands, notes Claude Code adds, and interruptions. */
export function typedText(record) {
  if (record.type !== "user" || record.isMeta || record.isCompactSummary) return null;
  const c = record.message?.content;
  if (Array.isArray(c) && c.some((b) => b?.type === "tool_result")) return null;
  const text = (typeof c === "string" ? c : Array.isArray(c) ? c.filter((b) => b?.type === "text").map((b) => b.text).join("\n") : "").trim();
  if (!text || /^<(command-|local-command-)/.test(text) || /^\[Request interrupted/.test(text)) return null;
  return text;
}

/** The chat events that redraw a saved conversation. */
export function historyEvents(records) {
  const texts = new Map();
  return activeBranch(records).flatMap((r) => {
    const typed = typedText(r);
    return typed ? [{ t: "user", id: r.uuid, text: typed }] : toEvents(r, texts).filter((e) => e.t !== "busy");
  });
}

/** The saved conversation of a session, as chat events; [] when there is none. */
export function loadHistory(cwd, sessionId) {
  const path = transcriptPath(cwd, sessionId);
  if (!existsSync(path)) return [];
  const records = readFileSync(path, "utf8").split("\n").flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
  return historyEvents(records);
}

// A resume or reconnect sends only these; the chat shows 20 and "Show earlier" reveals the rest.
export const REPLAY_TURNS = 100;
const ROW_EVENTS = new Set(["user", "assistant", "tool", "tool_result"]);

/** The history from the `turns`-th last message you sent; older events that are not messages, like the command list, stay. */
export function recentHistory(history, turns) {
  const users = history.flatMap((e, i) => (e.t === "user" ? [i] : []));
  const cut = users.length > turns ? users[users.length - turns] : 0;
  return history.filter((e, i) => i >= cut || !ROW_EVENTS.has(e.t));
}
