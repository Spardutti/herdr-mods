import { test } from "node:test";
import assert from "node:assert/strict";
import { buttonAction, clock, daysBefore, lastWork, parseRunning, secondsSince } from "./timer.js";

test("parseRunning returns the entry when the JSON says is_running", () => {
  const out = JSON.stringify({ id: "e1", is_running: true, project_name: "OpenMDI" });

  assert.deepEqual(parseRunning(out), { id: "e1", is_running: true, project_name: "OpenMDI" });
});

test("parseRunning returns null for the CLI's \"No timer is currently running.\" text", () => {
  assert.equal(parseRunning("No timer is currently running.\n"), null);
});

test("parseRunning returns null for a stopped entry", () => {
  assert.equal(parseRunning(JSON.stringify({ id: "e1", is_running: false })), null);
});

test("lastWork skips a newer entry without a task and takes the next one", () => {
  const entries = [{ project: "off", task: null }, { project: "p1", task: "t1" }, { project: "p2", task: "t2" }];

  assert.deepEqual(lastWork(entries), { project: "p1", task: "t1" });
});

test("lastWork returns null when no entry has a task", () => {
  assert.deepEqual([lastWork([]), lastWork([{ project: "off", task: null }])], [null, null]);
});

test("secondsSince counts whole seconds: 2h 5m 9.9s is 7509", () => {
  assert.equal(secondsSince("2026-11-30T10:00:00Z", Date.parse("2026-11-30T12:05:09.900Z")), 7509);
});

test("secondsSince is 0 when the clock is behind the start", () => {
  assert.equal(secondsSince("2026-11-30T10:00:00Z", Date.parse("2026-11-30T09:59:00Z")), 0);
});

test("clock shows 7509 seconds as \"02:05:09\"", () => {
  assert.equal(clock(7509), "02:05:09");
});

test("clock shows 0 seconds as \"00:00:00\"", () => {
  assert.equal(clock(0), "00:00:00");
});

const E1 = { id: "e1" };
const E2 = { id: "e2" };
for (const [want, shown, live, action] of [
  ["start", null, null, "start"],
  ["start", E1, null, "start"],
  ["start", E1, E1, "show"],
  ["stop", E1, E1, "stop"],
  ["stop", null, E2, "show"],
  ["stop", E1, null, "show"],
]) {
  test(`buttonAction ${want} with shown ${shown?.id ?? "none"} and live ${live?.id ?? "none"} is ${action}`, () => {
    assert.equal(buttonAction(want, shown, live), action);
  });
}

test("daysBefore(30) on 2026-11-30 is 2026-10-31", () => {
  assert.equal(daysBefore(Date.parse("2026-11-30T12:00:00Z"), 30), "2026-10-31");
});
