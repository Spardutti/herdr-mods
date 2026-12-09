import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { chatStatus, sharedEntry } from "./status.js";
import { EMPTY } from "./timeline.js";

const ask = { id: "r7", tool: "Bash", summary: "Bash: ls" };
const where = { folder: "/home/u/shop", machine: "wsl" };

test("chatStatus with one open ask and busy true is 'blocked'", () => {
  expect(chatStatus({ ...EMPTY, asks: [ask], busy: true })).toBe("blocked");
});

test("chatStatus with no asks and busy true is 'working'", () => {
  expect(chatStatus({ ...EMPTY, busy: true })).toBe("working");
});

test("chatStatus with no asks and busy false is 'idle'", () => {
  expect(chatStatus(EMPTY)).toBe("idle");
});

test("sharedEntry's title is the first user message's first line, cut to 60 chars", () => {
  const rows = [{ kind: "assistant", id: "m0", text: "hi" }, { kind: "user", id: "u1", text: `${"f".repeat(61)}\nmore` }, { kind: "user", id: "u2", text: "later" }];
  expect(sharedEntry({ ...EMPTY, rows }, where)).toEqual({ status: "idle", title: "f".repeat(60), folder: "/home/u/shop", machine: "wsl" });
});

test("sharedEntry's title is empty before the first message", () => {
  expect(sharedEntry(EMPTY, where).title).toBe("");
});

test("chatStatus idle with unseen true is 'done'", () => {
  expect(chatStatus(EMPTY, true)).toBe("done");
});

test("chatStatus busy with unseen true stays 'working'", () => {
  expect(chatStatus({ ...EMPTY, busy: true }, true)).toBe("working");
});

test("sharedEntry with unseen true shares status 'done'", () => {
  expect(sharedEntry(EMPTY, where, true).status).toBe("done");
});
