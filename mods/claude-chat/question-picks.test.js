import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { answersOf, togglePick } from "./question-picks.js";

const one = { question: "Which way?", multiSelect: false };
const many = { question: "Which parts?", multiSelect: true };

test("togglePick on a single-choice question replaces the pick", () => {
  const picks = togglePick(togglePick({}, one, "Left"), one, "Right");
  expect(picks).toEqual({ "Which way?": ["Right"] });
});

test("togglePick on a multi-choice question adds, and a second click removes", () => {
  const picks = togglePick(togglePick(togglePick({}, many, "A"), many, "B"), many, "A");
  expect(picks).toEqual({ "Which parts?": ["B"] });
});

test("answersOf joins multi picks with a comma once every question has one", () => {
  expect(answersOf([one, many], { "Which way?": ["Left"], "Which parts?": ["A", "B"] })).toEqual({ "Which way?": "Left", "Which parts?": "A, B" });
});

test("answersOf is null while a question has no pick", () => {
  expect(answersOf([one, many], { "Which way?": ["Left"], "Which parts?": [] })).toBe(null);
});
