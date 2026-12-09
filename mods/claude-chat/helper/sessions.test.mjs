import { test } from "node:test";
import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect } from "../../../test-support/expect.js";
import { SESSION_LIMIT, listSessions, sessionTitle } from "./sessions.mjs";

const typed = (text) => ({ type: "user", uuid: text, message: { role: "user", content: text } });
const meta = { type: "user", isMeta: true, message: { role: "user", content: "note" } };
const toolResult = { type: "user", message: { role: "user", content: [{ type: "tool_result", content: "ok" }] } };
const aiTitle = (aiTitle) => ({ type: "ai-title", aiTitle });
const customTitle = (customTitle) => ({ type: "custom-title", customTitle });
const id = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;

function folderWith(chats) {
  const home = mkdtempSync(join(tmpdir(), "sessions-"));
  const dir = join(home, ".claude", "projects", "-work-app");
  mkdirSync(dir, { recursive: true });
  for (const { n, records, at } of chats) {
    const path = join(dir, `${id(n)}.jsonl`);
    writeFileSync(path, records.map((r) => JSON.stringify(r)).join("\n") + "\n");
    utimesSync(path, at, at);
  }
  return home;
}

test("sessionTitle of [meta note, tool result, 'fix the\\nlogin bug'] gives 'fix the login bug'", () => {
  expect(sessionTitle([meta, toolResult, typed("fix the\nlogin bug")])).toBe("fix the login bug");
});

test("sessionTitle prefers Claude's title over the first message", () => {
  expect(sessionTitle([typed("hey"), aiTitle("Login bug")])).toBe("Login bug");
});

test("sessionTitle prefers your name over Claude's title", () => {
  expect(sessionTitle([aiTitle("Login bug"), customTitle("My fix")])).toBe("My fix");
});

test("sessionTitle takes the last of two Claude titles", () => {
  expect(sessionTitle([aiTitle("Old"), aiTitle("New")])).toBe("New");
});

test("sessionTitle of an 81-char message gives its first 80 chars", () => {
  expect(sessionTitle([typed("a".repeat(81))])).toBe("a".repeat(80));
});

test("sessionTitle of only meta records gives null", () => {
  expect(sessionTitle([meta, toolResult])).toBe(null);
});

test("listSessions over an old and a new chat gives the new one first", () => {
  const home = folderWith([{ n: 1, records: [typed("old")], at: 1000 }, { n: 2, records: [typed("new")], at: 2000 }]);
  expect(listSessions("/work/app", null, home)).toEqual([{ id: id(2), title: "new", at: 2000000 }, { id: id(1), title: "old", at: 1000000 }]);
});

test("listSessions leaves out the skip id and a chat with no title", () => {
  const home = folderWith([{ n: 1, records: [typed("keep")], at: 1000 }, { n: 2, records: [typed("this one")], at: 2000 }, { n: 3, records: [meta], at: 3000 }]);
  expect(listSessions("/work/app", id(2), home).map((s) => s.title)).toEqual(["keep"]);
});

test(`listSessions over ${SESSION_LIMIT + 1} chats gives the newest ${SESSION_LIMIT}`, () => {
  const chats = Array.from({ length: SESSION_LIMIT + 1 }, (_, i) => ({ n: i + 1, records: [typed(`c${i + 1}`)], at: 1000 + i }));
  const list = listSessions("/work/app", null, folderWith(chats));
  expect([list.length, list[0].title, list.at(-1).title]).toEqual([SESSION_LIMIT, `c${SESSION_LIMIT + 1}`, "c2"]);
});

test("listSessions for a folder Claude never ran in gives []", () => {
  expect(listSessions("/work/app", null, mkdtempSync(join(tmpdir(), "sessions-")))).toEqual([]);
});

test("sessionTitle skips a blank Claude title and gives the first message", () => {
  expect(sessionTitle([typed("hey"), aiTitle("  ")])).toBe("hey");
});

test("listSessions orders two chats changed at the same time by id", () => {
  const home = folderWith([{ n: 2, records: [typed("second")], at: 1000 }, { n: 1, records: [typed("first")], at: 1000 }]);
  expect(listSessions("/work/app", null, home).map((s) => s.title)).toEqual(["first", "second"]);
});
