import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { groupTurns, newestTurns } from "./turns.js";
import { modelName, statusItems } from "./statusline.js";

const user = (id) => ({ kind: "user", id, text: id });
const tool = (id, name, summary, extra = {}) => ({ kind: "tool", id, name, summary, edit: null, result: null, ...extra });
const said = (id) => ({ kind: "assistant", id, text: id });

test("groupTurns puts each message's steps and answers under it", () => {
  const turns = groupTurns([user("u1"), said("a1"), tool("t1", "Bash", "Bash: ls"), said("a2"), user("u2"), said("a3")]);
  expect(turns.map((t) => [t.id, t.steps.map((s) => s.id), t.answers.map((a) => a.id)])).toEqual([["u1", ["t1"], ["a1", "a2"]], ["u2", [], ["a3"]]]);
});

test("groupTurns gives rows before any message a turn with no user", () => {
  const [first] = groupTurns([said("a0"), user("u1")]);
  expect([first.id, first.user, first.answers.length]).toEqual(["start", null, 1]);
});

test("groupTurns of no rows is no turns", () => {
  expect(groupTurns([])).toEqual([]);
});

test("modelName turns claude-opus-5-5 into Opus 5.5 and keeps an unknown id", () => {
  expect([modelName("claude-opus-5-5"), modelName("gpt-9"), modelName(undefined)]).toEqual(["Opus 5.5", "gpt-9", null]);
});

test("statusItems shows model, context, branch and week in order", () => {
  const items = statusItems({ model: "claude-opus-5-5", ctxTokens: 400000, ctxWindow: 1000000, week: 0.49 }, "feat/claude-chat");
  expect(items.map((i) => i.text)).toEqual(["Opus 5.5", "ctx: 40%", "feat/claude-chat", "week: 49%"]);
});

test("statusItems leaves out what is not known yet", () => {
  expect(statusItems({ ctxTokens: 10 }, null)).toEqual([]);
});

const turnsOf = (n) => Array.from({ length: n }, (_, i) => ({ id: `t${i}` }));

test("newestTurns of 20 turns showing 20 hides none", () => {
  const { hidden, turns } = newestTurns(turnsOf(20), 20);
  expect([hidden, turns.length, turns[0].id]).toEqual([0, 20, "t0"]);
});

test("newestTurns of 21 turns showing 20 hides the oldest one", () => {
  const { hidden, turns } = newestTurns(turnsOf(21), 20);
  expect([hidden, turns.length, turns[0].id, turns.at(-1).id]).toEqual([1, 20, "t1", "t20"]);
});

test("newestTurns of 3 turns showing 20 shows all 3", () => {
  expect(newestTurns(turnsOf(3), 20)).toEqual({ hidden: 0, turns: turnsOf(3) });
});
