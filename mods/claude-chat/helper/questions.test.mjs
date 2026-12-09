import { test } from "node:test";
import { expect } from "../../../test-support/expect.js";
import { questionsOf, withAnswers } from "./questions.mjs";

const Q = { question: "Which way?", header: "Way", multiSelect: false, options: [{ label: "Left", description: "go left" }, { label: "Right", description: "go right" }] };

test("questionsOf keeps question, header, multiSelect and each option's label and description", () => {
  expect(questionsOf({ questions: [{ ...Q, extra: 1 }] })).toEqual([Q]);
});

test("questionsOf of input with no questions is null", () => {
  expect([questionsOf({}), questionsOf({ questions: [{ header: "x" }] })]).toEqual([null, null]);
});

test("withAnswers adds answers to asked questions and drops one Claude never asked", () => {
  const request = { tool_name: "AskUserQuestion", input: { questions: [Q] } };
  expect(withAnswers(request, { "Which way?": "Left", "Delete everything?": "Yes" }).input).toEqual({ questions: [Q], answers: { "Which way?": "Left" } });
});

test("withAnswers drops an answer over 2000 characters and keeps one of exactly 2000", () => {
  const request = { input: { questions: [Q, { ...Q, question: "Why?" }] } };
  const answers = withAnswers(request, { "Which way?": "x".repeat(2000), "Why?": "y".repeat(2001) }).input.answers;
  expect(Object.keys(answers)).toEqual(["Which way?"]);
});

test("questionsOf of a question with no options is null, so the plain Allow/Deny card shows", () => {
  expect(questionsOf({ questions: [{ ...Q, options: [] }] })).toBe(null);
});
