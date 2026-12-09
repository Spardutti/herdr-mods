import { test } from "node:test";
import { expect } from "../../../test-support/expect.js";
import { systemEvents } from "./tasks.mjs";

const sys = (subtype, fields) => ({ type: "system", subtype, ...fields });

test("task_started for an agent gives a running agent with its name and type", () => {
  const record = sys("task_started", { task_id: "a1", task_type: "local_agent", description: "count files", subagent_type: "general-purpose", written_at: "2026-12-09T09:53:36.272Z" });
  expect(systemEvents(record)).toEqual([{ t: "agent", id: "a1", name: "count files", kind: "general-purpose", status: "running", step: "", at: 1796810016272 }]);
});

test("task_started with no name, type or time falls back to Agent, '' and null", () => {
  expect(systemEvents(sys("task_started", { task_id: "a2", task_type: "local_agent" }))).toEqual([{ t: "agent", id: "a2", name: "Agent", kind: "", status: "running", step: "", at: null }]);
});

test("task_started for a background shell gives nothing", () => {
  expect(systemEvents(sys("task_started", { task_id: "b1", task_type: "local_bash", description: "sleep" }))).toEqual([]);
});

test("task_progress gives the agent's current step", () => {
  expect(systemEvents(sys("task_progress", { task_id: "a1", description: "Running Count entries in /etc" }))).toEqual([{ t: "agent_step", id: "a1", step: "Running Count entries in /etc" }]);
});

test("task_updated with status completed gives agent_done", () => {
  expect(systemEvents(sys("task_updated", { task_id: "a1", patch: { status: "completed", end_time: 5 } }))).toEqual([{ t: "agent_done", id: "a1", status: "completed" }]);
});

test("task_updated without a status gives nothing", () => {
  expect(systemEvents(sys("task_updated", { task_id: "a1", patch: { end_time: 5 } }))).toEqual([]);
});

test("task_notification with status failed gives agent_done failed", () => {
  expect(systemEvents(sys("task_notification", { task_id: "a1", status: "failed" }))).toEqual([{ t: "agent_done", id: "a1", status: "failed" }]);
});

test("status requesting marks Claude busy", () => {
  expect(systemEvents(sys("status", { status: "requesting" }))).toEqual([{ t: "busy", busy: true }]);
});

test("a system record of another subtype gives nothing", () => {
  expect(systemEvents(sys("init", { session_id: "s" }))).toEqual([]);
});
