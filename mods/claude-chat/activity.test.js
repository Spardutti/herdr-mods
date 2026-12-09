import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { activity, elapsed } from "./activity.js";

const tool = (name, summary, result = null) => ({ kind: "tool", id: "t1", name, summary, edit: null, result });
const MIN = 60_000;

for (const [name, summary, expected] of [
  ["Bash", "Bash: npm test", { verb: "Running", target: "npm test" }],
  ["Read", "Read: /repo/mods/main.js", { verb: "Reading", target: "main.js" }],
  ["Edit", "Edit: /repo/view.js", { verb: "Editing", target: "view.js" }],
  ["Grep", "Grep: login", { verb: "Searching", target: "login" }],
  ["mcp__github__search", "mcp__github__search", { verb: "Using github", target: "" }],
  ["TodoWrite", "TodoWrite", { verb: "Using TodoWrite", target: "" }],
]) {
  test(`activity of a running ${name} gives ${expected.verb} '${expected.target}'`, () => {
    expect(activity([tool(name, summary)])).toEqual({ ...expected, thinking: false });
  });
}

test("activity of a Bash call that finished gives Ran 'ls' while thinking", () => {
  expect(activity([tool("Bash", "Bash: ls", { text: "ok", error: false })])).toEqual({ verb: "Ran", target: "ls", thinking: true });
});

test("activity of a plugin tool that finished gives Used <server> while thinking", () => {
  expect(activity([tool("mcp__github__search", "mcp__github__search", { text: "ok", error: false })])).toEqual({ verb: "Used github", target: "", thinking: true });
});

test("activity of a growing answer gives Writing", () => {
  expect(activity([{ kind: "user", id: "u1", text: "hi" }, { kind: "assistant", id: "a1", text: "Sure" }])).toEqual({ verb: "Writing", target: "", thinking: false });
});

test("activity of no rows gives Thinking", () => {
  expect(activity([])).toEqual({ verb: "Thinking", target: "", thinking: false });
});

for (const [gap, expected] of [[MIN - 1, "<1m"], [MIN, "1m"], [60 * MIN - 1, "59m"], [60 * MIN, "1h 0m"], [65 * MIN, "1h 5m"]]) {
  test(`elapsed of ${gap}ms gives '${expected}'`, () => {
    expect(elapsed(0, gap)).toBe(expected);
  });
}
