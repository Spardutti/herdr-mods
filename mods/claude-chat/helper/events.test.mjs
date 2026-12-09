import { test } from "node:test";
import { expect } from "../../../test-support/expect.js";
import { toEvents, toolSummary } from "./events.mjs";

const delta = (text, over = {}) => ({
  type: "stream_event", api_message_id: "m1", parent_tool_use_id: null,
  event: { type: "content_block_delta", index: 0, delta: { type: "text_delta", text } }, ...over,
});

test("a text_delta 'Hel' then 'lo' for message m1 yields assistant m1 text 'Hello'", () => {
  const texts = new Map();
  toEvents(delta("Hel"), texts);
  expect(toEvents(delta("lo"), texts)).toEqual([{ t: "assistant", id: "m1:0", text: "Hello" }]);
});

test("a text_delta from a sub-agent yields no events", () => {
  expect(toEvents(delta("x", { parent_tool_use_id: "toolu_1" }), new Map())).toEqual([]);
});

test("a full assistant record yields its text and its tool call in order", () => {
  const record = { type: "assistant", message: { id: "m2", content: [
    { type: "text", text: "Running it" },
    { type: "tool_use", id: "toolu_9", name: "Bash", input: { command: "npm test" } },
  ] } };
  expect(toEvents(record, new Map())).toEqual([
    { t: "assistant", id: "m2:t0", text: "Running it" },
    { t: "tool", id: "toolu_9", name: "Bash", summary: "Bash: npm test", edit: null },
  ]);
});

test("a can_use_tool request r7 for Bash {command:'ls'} yields ask r7, tool Bash, summary 'Bash: ls'", () => {
  const record = { type: "control_request", request_id: "r7", request: { subtype: "can_use_tool", tool_name: "Bash", input: { command: "ls" } } };
  expect(toEvents(record, new Map())).toEqual([{ t: "ask", id: "r7", tool: "Bash", summary: "Bash: ls", canAlways: false, questions: null }]);
});

test("a control_request that is not can_use_tool yields no events", () => {
  expect(toEvents({ type: "control_request", request_id: "r1", request: { subtype: "initialize" } }, new Map())).toEqual([]);
});

test("a successful result record yields busy false", () => {
  expect(toEvents({ type: "result", subtype: "success", is_error: false }, new Map())).toEqual([{ t: "busy", busy: false }]);
});

test("an interrupted result yields busy false and no error", () => {
  expect(toEvents({ type: "result", subtype: "error_during_execution", is_error: true }, new Map())).toEqual([{ t: "busy", busy: false }]);
});

test("a failed result yields busy false then its error text", () => {
  const record = { type: "result", subtype: "success", is_error: true, result: "API Error: 529 overloaded" };
  expect(toEvents(record, new Map())).toEqual([{ t: "busy", busy: false }, { t: "error", text: "API Error: 529 overloaded" }]);
});

test("a record of an unknown type yields no events", () => {
  expect(toEvents({ type: "rate_limit_event" }, new Map())).toEqual([]);
});

test("toolSummary('Edit', {file_path:'/a/b.js'}) is 'Edit: /a/b.js'", () => {
  expect(toolSummary("Edit", { file_path: "/a/b.js" })).toBe("Edit: /a/b.js");
});

test("toolSummary keeps only the first line of a long command", () => {
  expect(toolSummary("Bash", { command: "echo a\necho b" })).toBe("Bash: echo a");
});

test("toolSummary('Mystery', {}) is 'Mystery'", () => {
  expect(toolSummary("Mystery", {})).toBe("Mystery");
});

test("toolSummary cuts a command at 160 characters", () => {
  expect(toolSummary("Bash", { command: "x".repeat(161) })).toBe(`Bash: ${"x".repeat(160)}`);
});

test("toolSummary skips an empty field and uses the next telling one", () => {
  expect(toolSummary("Grep", { command: "", pattern: "TODO" })).toBe("Grep: TODO");
});

test("toolSummary with no input is the tool name", () => {
  expect(toolSummary("Read", undefined)).toBe("Read");
});

test("a text_delta that is not text yields no events", () => {
  const record = delta("x");
  record.event.delta = { type: "thinking_delta", thinking: "hm" };
  expect(toEvents(record, new Map())).toEqual([]);
});

test("a failed result with no text says Claude stopped with an error", () => {
  expect(toEvents({ type: "result", subtype: "success", is_error: true }, new Map())[1]).toEqual({ t: "error", text: "Claude stopped with an error." });
});

test("a can_use_tool request with an addRules suggestion can be always allowed", () => {
  const record = { type: "control_request", request_id: "r8", request: { subtype: "can_use_tool", tool_name: "Bash", input: { command: "ls" }, permission_suggestions: [{ type: "addRules" }] } };
  expect(toEvents(record, new Map())[0].canAlways).toBe(true);
});

test("a user record with a tool result yields its text and error flag", () => {
  const record = { type: "user", message: { content: [{ type: "tool_result", tool_use_id: "toolu_1", content: "41 passed", is_error: false }] } };
  expect(toEvents(record, new Map())).toEqual([{ t: "tool_result", id: "toolu_1", text: "41 passed", error: false }]);
});

test("an Edit tool call carries its before and after text", () => {
  const record = { type: "assistant", message: { id: "m3", content: [{ type: "tool_use", id: "t2", name: "Edit", input: { file_path: "/a.py", old_string: "x = 1", new_string: "x = 2" } }] } };
  expect(toEvents(record, new Map())[0].edit).toEqual({ before: "x = 1", after: "x = 2" });
});

test("an init record yields the model as a meta event", () => {
  expect(toEvents({ type: "system", subtype: "init", model: "claude-opus-5-5" }, new Map())).toEqual([{ t: "meta", model: "claude-opus-5-5" }]);
});

test("streamed text after thinking and its finished record share one id", () => {
  const texts = new Map();
  const streamedText = { type: "stream_event", api_message_id: "m9", parent_tool_use_id: null, event: { type: "content_block_delta", index: 1, delta: { type: "text_delta", text: "done" } } };
  const [live] = toEvents(streamedText, texts);
  const [final] = toEvents({ type: "assistant", message: { id: "m9", content: [{ type: "text", text: "done" }] } }, texts);
  expect([live.id, final.id]).toEqual(["m9:1", "m9:1"]);
});

test("a finished text with nothing streamed gets its own id per block", () => {
  const texts = new Map();
  const ids = toEvents({ type: "assistant", message: { id: "m8", content: [{ type: "text", text: "a" }, { type: "text", text: "b" }] } }, texts).map((e) => e.id);
  expect(ids).toEqual(["m8:t0", "m8:t1"]);
});

test("Claude's commands answer becomes one commands event with deliver in it", () => {
  const record = { type: "control_response", response: { request_id: "commands", response: { commands: [{ name: "deliver", description: "Ship" }] } } };
  expect(toEvents(record, new Map())).toEqual([{ t: "commands", list: [{ name: "deliver", description: "Ship", hint: "" }] }]);
});

test("a control_response for another request gives no events", () => {
  expect(toEvents({ type: "control_response", response: { request_id: "r9" } }, new Map())).toEqual([]);
});

test("an AskUserQuestion request becomes an ask with its questions", () => {
  const q = { question: "Which way?", header: "Way", multiSelect: false, options: [{ label: "Left", description: "" }, { label: "Right", description: "" }] };
  const [ask] = toEvents({ type: "control_request", request_id: "r1", request: { subtype: "can_use_tool", tool_name: "AskUserQuestion", input: { questions: [q] } } }, new Map());
  expect([ask.t, ask.id, ask.questions]).toEqual(["ask", "r1", [q]]);
});
