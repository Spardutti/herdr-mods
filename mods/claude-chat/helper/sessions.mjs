import { readFileSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { transcriptPath, typedText } from "./history.mjs";

export const SESSION_LIMIT = 20;
const TITLE_CHARS = 80;
const SESSION_FILE = /^([0-9a-f-]{36})\.jsonl$/;

function lastOf(records, type, key) {
  const found = records.findLast((r) => r?.type === type && typeof r[key] === "string" && r[key].trim());
  return found?.[key] ?? null;
}

function firstTyped(records) {
  for (const r of records) {
    const text = r ? typedText(r) : null;
    if (text) return text;
  }
  return null;
}

/** A saved chat's title: the name you gave it, else Claude's, else your first message; one line, or null. */
export function sessionTitle(records) {
  const title = lastOf(records, "custom-title", "customTitle") ?? lastOf(records, "ai-title", "aiTitle") ?? firstTyped(records);
  return title ? title.replace(/\s+/g, " ").trim().slice(0, TITLE_CHARS) : null;
}

function readRecords(path) {
  return readFileSync(path, "utf8").split("\n").flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
}

function savedFiles(dir) {
  try {
    return readdirSync(dir).flatMap((name) => {
      const id = SESSION_FILE.exec(name)?.[1];
      return id ? [{ id, path: join(dir, name), at: statSync(join(dir, name)).mtimeMs }] : [];
    });
  } catch {
    return [];
  }
}

/** This folder's saved chats, newest change first, at most SESSION_LIMIT, leaving out `skip` and chats with no title. */
export function listSessions(cwd, skip, home = homedir()) {
  const files = savedFiles(dirname(transcriptPath(cwd, "x", home))).filter((f) => f.id !== skip).sort((a, b) => b.at - a.at || a.id.localeCompare(b.id));
  const list = [];
  for (const { id, path, at } of files) {
    if (list.length >= SESSION_LIMIT) break;
    const title = sessionTitle(readRecords(path));
    if (title) list.push({ id, title, at });
  }
  return list;
}
