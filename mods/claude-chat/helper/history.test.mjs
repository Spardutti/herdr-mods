import { test } from "node:test";
import { expect } from "../../../test-support/expect.js";
import { activeBranch, historyEvents, recentHistory, transcriptPath, typedText } from "./history.mjs";

const rec = (uuid, parentUuid, type, content, extra = {}) => ({ uuid, parentUuid, type, message: { id: `m-${uuid}`, content }, ...extra });

test("transcriptPath turns every non-alphanumeric of the folder into a dash", () => {
  expect(transcriptPath("/no/such/my_repo.v2", "abc", "/home/u")).toBe("/home/u/.claude/projects/-no-such-my-repo-v2/abc.jsonl");
});

test("transcriptPath cuts a name over 200 characters and adds a hash", () => {
  const name = transcriptPath(`/${"a".repeat(250)}`, "s", "/h").split("/").at(-2);
  expect([name.length, name.slice(0, 5)]).toEqual([209, "-aaaa"]);
});

test("activeBranch follows parents back from the newest record and drops a branch left behind", () => {
  const records = [rec("1", null, "user", "hi"), rec("2", "1", "assistant", []), rec("x", "1", "assistant", []), rec("3", "2", "user", "next")];
  expect(activeBranch(records).map((r) => r.uuid)).toEqual(["1", "2", "3"]);
});

test("activeBranch skips side-chain records", () => {
  expect(activeBranch([rec("1", null, "user", "hi"), rec("2", "1", "user", "sub", { isSidechain: true })]).map((r) => r.uuid)).toEqual(["1"]);
});

test("typedText keeps what you typed and drops tool results, commands, notes and interruptions", () => {
  const cases = [
    rec("a", null, "user", "fix it"),
    rec("b", null, "user", [{ type: "tool_result", tool_use_id: "t", content: "x" }]),
    rec("c", null, "user", "<command-name>/clear</command-name>"),
    rec("d", null, "user", "note", { isMeta: true }),
    rec("e", null, "user", "[Request interrupted by user]"),
  ];
  expect(cases.map(typedText)).toEqual(["fix it", null, null, null, null]);
});

test("historyEvents redraws a saved turn: your message, Claude's step and its result, then the answer", () => {
  const records = [
    rec("1", null, "user", "list files"),
    rec("2", "1", "assistant", [{ type: "tool_use", id: "t1", name: "Bash", input: { command: "ls" } }]),
    rec("3", "2", "user", [{ type: "tool_result", tool_use_id: "t1", content: "a.py", is_error: false }]),
    rec("4", "3", "assistant", [{ type: "text", text: "One file." }]),
  ];
  expect(historyEvents(records).map((e) => `${e.t}:${e.text ?? e.name ?? ""}`)).toEqual(["user:list files", "tool:Bash", "tool_result:a.py", "assistant:One file."]);
});

const ev = (t, text) => ({ t, text });

test("recentHistory with 3 turns keeping 2 drops the first turn's rows and keeps the command list", () => {
  const history = [ev("commands"), ev("user", "a"), ev("assistant", "A"), ev("tool", "t1"), ev("tool_result", "r1"), ev("user", "b"), ev("assistant", "B"), ev("user", "c")];
  expect(recentHistory(history, 2).map((e) => `${e.t}:${e.text ?? ""}`)).toEqual(["commands:", "user:b", "assistant:B", "user:c"]);
});

test("recentHistory with exactly 2 turns keeping 2 keeps everything", () => {
  const history = [ev("user", "a"), ev("assistant", "A"), ev("user", "b")];
  expect(recentHistory(history, 2)).toEqual(history);
});
