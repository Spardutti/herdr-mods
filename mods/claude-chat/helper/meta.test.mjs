import { test } from "node:test";
import { expect } from "../../../test-support/expect.js";
import { metaOf } from "./meta.mjs";

test("an assistant message's usage adds up to the context in use", () => {
  const record = { type: "assistant", message: { usage: { input_tokens: 2, cache_read_input_tokens: 15265, cache_creation_input_tokens: 9948 } } };
  expect(metaOf(record)).toEqual({ ctxTokens: 25215 });
});

test("an assistant message with no usage gives nothing", () => {
  expect(metaOf({ type: "assistant", message: {} })).toBe(null);
});

test("a result gives the largest context window of the models it used", () => {
  const record = { type: "result", modelUsage: { a: { contextWindow: 200000 }, b: { contextWindow: 1000000 } } };
  expect(metaOf(record)).toEqual({ ctxWindow: 1000000 });
});

test("a rate limit event gives the weekly use and when it resets", () => {
  const record = { type: "rate_limit_event", rate_limit_info: { unifiedWindows: { seven_day: { utilization: 0.51, resetsAt: 1793854800 } } } };
  expect(metaOf(record)).toEqual({ week: 0.51, weekResets: 1793854800 });
});

test("a rate limit event without a weekly window gives nothing", () => {
  expect(metaOf({ type: "rate_limit_event", rate_limit_info: {} })).toBe(null);
});
