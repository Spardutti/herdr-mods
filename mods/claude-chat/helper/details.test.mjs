import { test } from "node:test";
import { expect } from "../../../test-support/expect.js";
import { editOf, toolResults } from "./details.mjs";

test("editOf a Write is empty before and the file after", () => {
  expect(editOf("Write", { content: "print(1)" })).toEqual({ before: "", after: "print(1)" });
});

test("editOf a MultiEdit joins every edit's text", () => {
  expect(editOf("MultiEdit", { edits: [{ old_string: "a", new_string: "b" }, { old_string: "c", new_string: "d" }] })).toEqual({ before: "a\nc", after: "b\nd" });
});

test("editOf a Bash call is null", () => {
  expect(editOf("Bash", { command: "ls" })).toBe(null);
});

test("editOf cuts text over 4000 characters and says how much was left out", () => {
  expect(editOf("Write", { content: "x".repeat(4001) }).after).toBe(`${"x".repeat(4000)}\n… (1 more characters)`);
});

test("toolResults joins text blocks and marks images", () => {
  const message = { content: [{ type: "tool_result", tool_use_id: "t1", content: [{ type: "text", text: "a" }, { type: "image" }], is_error: true }] };
  expect(toolResults(message)).toEqual([{ t: "tool_result", id: "t1", text: "a\n[image]", error: true }]);
});

test("toolResults of a plain user message is empty", () => {
  expect(toolResults({ content: "hello" })).toEqual([]);
});
