import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { afterEvent } from "./alert.js";
import { EMPTY } from "./timeline.js";

const live = { ...EMPTY, live: true };
const ask = { id: "r7", tool: "Bash", summary: "Bash: ls" };

test("a live chat that goes working → idle while you look away turns unseen and alerts 'Claude finished' with the done sound", () => {
  expect(afterEvent({ was: "working", state: live, unseen: false, looking: false })).toEqual({
    unseen: true, alert: { title: "Claude finished", level: "success", sound: "done" },
  });
});

test("working → idle while you look stays seen and makes no alert", () => {
  expect(afterEvent({ was: "working", state: live, unseen: false, looking: true })).toEqual({ unseen: false, alert: null });
});

test("history sent again before 'replayed' makes no alert and no unseen: the pop-up flood", () => {
  expect(afterEvent({ was: "working", state: EMPTY, unseen: false, looking: false })).toEqual({ unseen: false, alert: null });
});

test("working → blocked while you look away alerts 'Claude needs you' with the blocked sound", () => {
  expect(afterEvent({ was: "working", state: { ...live, busy: true, asks: [ask] }, unseen: false, looking: false }).alert)
    .toEqual({ title: "Claude needs you", level: "warning", sound: "blocked" });
});

test("working → blocked while you look makes no alert", () => {
  expect(afterEvent({ was: "working", state: { ...live, busy: true, asks: [ask] }, unseen: false, looking: true }).alert).toBe(null);
});

test("done staying done on a meta event makes no second alert", () => {
  expect(afterEvent({ was: "done", state: live, unseen: true, looking: false })).toEqual({ unseen: true, alert: null });
});

test("an unseen chat that starts working again drops unseen", () => {
  expect(afterEvent({ was: "done", state: { ...live, busy: true }, unseen: true, looking: false })).toEqual({ unseen: false, alert: null });
});

test("idle → idle never alerts", () => {
  expect(afterEvent({ was: "idle", state: live, unseen: false, looking: false })).toEqual({ unseen: false, alert: null });
});
