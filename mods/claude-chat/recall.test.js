import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { Recall, sentTexts } from "./recall.js";

const SENT = ["first", "second", "third"];

test("up three times gives third, second, first, then null", () => {
  const recall = new Recall();
  expect([recall.up(SENT), recall.up(SENT), recall.up(SENT), recall.up(SENT)]).toEqual(["third", "second", "first", null]);
});

test("down after two ups gives third, then '' past the newest, then null", () => {
  const recall = new Recall();
  recall.up(SENT);
  recall.up(SENT);
  expect([recall.down(SENT), recall.down(SENT), recall.down(SENT)]).toEqual(["third", "", null]);
});

test("up with nothing sent gives null", () => {
  expect(new Recall().up([])).toBe(null);
});

test("ready is true for an empty input and for the recalled text", () => {
  const recall = new Recall();
  recall.up(SENT);
  expect([recall.ready(""), recall.ready("third")]).toEqual([true, true]);
});

test("ready is false once the recalled text is edited", () => {
  const recall = new Recall();
  recall.up(SENT);
  expect(recall.ready("third!")).toBe(false);
});

test("reset starts over from the newest", () => {
  const recall = new Recall();
  recall.up(SENT);
  recall.up(SENT);
  recall.reset();
  expect([recall.shown, recall.up(SENT)]).toEqual([null, "third"]);
});

test("sentTexts keeps only your messages, oldest first", () => {
  const rows = [{ kind: "user", id: "u1", text: "a" }, { kind: "assistant", id: "x", text: "b" }, { kind: "user", id: "u2", text: "c" }];
  expect(sentTexts(rows)).toEqual(["a", "c"]);
});
