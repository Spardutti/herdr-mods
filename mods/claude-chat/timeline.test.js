import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { EMPTY, applyEvent } from "./timeline.js";

const run = (...events) => events.reduce(applyEvent, EMPTY);

test("commands event with list [{name: 'deliver'}] sets state.commands to [{name: 'deliver'}]", () => {
  expect(run({ t: "commands", list: [{ name: "deliver" }] }).commands).toEqual([{ name: "deliver" }]);
});

test("EMPTY.commands is [], and a commands event with no list keeps []", () => {
  expect([EMPTY.commands, run({ t: "commands" }).commands]).toEqual([[], []]);
});

test("assistant m1 'Hel' then assistant m1 'Hello' leaves one row with text 'Hello'", () => {
  const s = run({ t: "assistant", id: "m1", text: "Hel" }, { t: "assistant", id: "m1", text: "Hello" });
  expect(s.rows).toEqual([{ kind: "assistant", id: "m1", text: "Hello" }]);
});

test("user u1, assistant m1, then a tool call keep rows in that order", () => {
  const s = run({ t: "user", id: "u1", text: "hi" }, { t: "assistant", id: "m1", text: "ok" }, { t: "tool", id: "x", name: "Bash", summary: "Bash: ls" });
  expect(s.rows.map((r) => `${r.kind}:${r.id}`)).toEqual(["user:u1", "assistant:m1", "tool:x"]);
});

test("an update to the first of two rows keeps it first", () => {
  const s = run({ t: "assistant", id: "a", text: "1" }, { t: "assistant", id: "b", text: "2" }, { t: "assistant", id: "a", text: "1!" });
  expect(s.rows.map((r) => r.text)).toEqual(["1!", "2"]);
});

test("ask r7 then ask_done r7 leaves asks []", () => {
  expect(run({ t: "ask", id: "r7", tool: "Bash", summary: "Bash: ls" }, { t: "ask_done", id: "r7" }).asks).toEqual([]);
});

test("ask_done r7 keeps the other open ask r8", () => {
  const s = run({ t: "ask", id: "r7", tool: "Bash", summary: "a" }, { t: "ask", id: "r8", tool: "Edit", summary: "b" }, { t: "ask_done", id: "r7" });
  expect(s.asks).toEqual([{ id: "r8", tool: "Edit", summary: "b", canAlways: false, questions: null }]);
});

test("busy true then busy false leaves busy false", () => {
  expect(run({ t: "busy", busy: true }, { t: "busy", busy: false }).busy).toBe(false);
});

test("an error shows until the next user message clears it", () => {
  const failed = run({ t: "error", text: "Claude stopped (exit 1)." });
  expect([failed.error, applyEvent(failed, { t: "user", id: "u2", text: "again" }).error]).toEqual(["Claude stopped (exit 1).", null]);
});

test("an event of unknown type returns the state unchanged", () => {
  expect(applyEvent(EMPTY, { t: "shell" })).toBe(EMPTY);
});

test("a tool result fills in its tool's row and leaves other rows alone", () => {
  const s = run({ t: "tool", id: "a", name: "Bash", summary: "Bash: ls" }, { t: "tool", id: "b", name: "Read", summary: "Read: x" }, { t: "tool_result", id: "a", text: "x.py", error: false });
  expect(s.rows.map((r) => r.result)).toEqual([{ text: "x.py", error: false }, null]);
});

test("meta events merge, a later fact replacing an earlier one", () => {
  const s = run({ t: "meta", model: "claude-opus-5-5", ctxTokens: 10 }, { t: "meta", ctxTokens: 25 });
  expect(s.meta).toEqual({ model: "claude-opus-5-5", ctxTokens: 25 });
});

test("EMPTY.live is false; a replayed event sets live to true", () => {
  expect([EMPTY.live, run({ t: "replayed" }).live]).toEqual([false, true]);
});

test("a sessions event with [a, b] sets state.sessions to [a, b]", () => {
  const list = [{ id: "a", title: "A", at: 1 }, { id: "b", title: "B", at: 2 }];
  expect(run({ t: "sessions", list }).sessions).toEqual(list);
});

test("a sessions event with no list sets state.sessions to []", () => {
  expect(run({ t: "sessions" }).sessions).toEqual([]);
});

test("a reset event clears rows, asks, error and live, and keeps commands", () => {
  const commands = [{ name: "deliver", description: "", hint: "" }];
  const state = run(
    { t: "commands", list: commands }, { t: "user", id: "u1", text: "hi" }, { t: "ask", id: "r1", tool: "Bash", summary: "ls" },
    { t: "error", text: "boom" }, { t: "replayed" }, { t: "sessions", list: [] }, { t: "reset" },
  );
  expect(state).toEqual({ ...EMPTY, commands });
});

const started = (id) => ({ t: "agent", id, name: `agent ${id}`, kind: "general-purpose", status: "running", step: "", at: 1000 });

test("an agent event adds a running agent", () => {
  expect(run(started("a1")).agents).toEqual([{ id: "a1", name: "agent a1", kind: "general-purpose", status: "running", step: "", at: 1000 }]);
});

test("agent_step sets only that agent's step", () => {
  const state = run(started("a1"), started("a2"), { t: "agent_step", id: "a2", step: "Running ls" });
  expect(state.agents.map((a) => a.step)).toEqual(["", "Running ls"]);
});

test("agent_done sets only that agent's status", () => {
  const state = run(started("a1"), started("a2"), { t: "agent_done", id: "a1", status: "completed" });
  expect(state.agents.map((a) => a.status)).toEqual(["completed", "running"]);
});

test("your next message drops finished agents and keeps running ones", () => {
  const state = run(started("a1"), started("a2"), { t: "agent_done", id: "a1", status: "completed" }, { t: "user", id: "u1", text: "next" });
  expect(state.agents.map((a) => a.id)).toEqual(["a2"]);
});

test("Claude going idle with every agent finished clears the agents", () => {
  const state = run(started("a1"), { t: "agent_done", id: "a1", status: "completed" }, { t: "busy", busy: false });
  expect(state.agents).toEqual([]);
});

test("Claude going idle while an agent still runs keeps the agents", () => {
  const state = run(started("a1"), started("a2"), { t: "agent_done", id: "a1", status: "completed" }, { t: "busy", busy: false });
  expect(state.agents.map((a) => a.id)).toEqual(["a1", "a2"]);
});

test("an ask with questions keeps them", () => {
  const q = [{ question: "Which way?", header: "", multiSelect: false, options: [] }];
  expect(applyEvent(EMPTY, { t: "ask", id: "r1", tool: "AskUserQuestion", summary: "", questions: q }).asks[0].questions).toEqual(q);
});
