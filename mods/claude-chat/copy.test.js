import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { COPY_COMMAND, NOTHING_TO_COPY, asksCopy, copyReply, lastReply, withCopy } from "./copy.js";

const row = (kind, text) => ({ kind, id: `${kind}-${text}`, text });

test("lastReply joins Claude's text after your last message and skips tools", () => {
  const rows = [row("user", "q1"), row("assistant", "old"), row("user", "q2"), row("assistant", "First."), { kind: "tool", id: "t1" }, row("assistant", "Done.")];
  expect(lastReply(rows)).toBe("First.\n\nDone.");
});

test("lastReply is empty before Claude has replied", () => {
  expect([lastReply([]), lastReply([row("user", "q1")])]).toEqual(["", ""]);
});

test("asksCopy is true for /copy with spaces, false for /copy 2 and /copyx", () => {
  expect([asksCopy("  /copy "), asksCopy("/copy 2"), asksCopy("/copyx")]).toEqual([true, false, false]);
});

test("withCopy puts ours first and drops Claude's own copy", () => {
  expect(withCopy([{ name: "copy" }, { name: "init" }])).toEqual([COPY_COMMAND, { name: "init" }]);
});

test("lastReply right after you send a new message is Claude's previous reply", () => {
  expect(lastReply([row("user", "q1"), row("assistant", "Answer one."), row("user", "thanks")])).toBe("Answer one.");
});

test("a /copy that works clears an earlier 'Nothing to copy yet.'", () => {
  const chat = { state: { rows: [row("user", "q1"), row("assistant", "A.")], error: NOTHING_TO_COPY }, input: { set_value: () => {} }, copy: () => {} };
  copyReply(chat, { notify: () => {} });
  expect(chat.state.error).toBe(null);
});
