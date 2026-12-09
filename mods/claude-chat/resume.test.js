import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { ago, asksResume, firstShown, withResume } from "./resume.js";

const command = (name, description = "") => ({ name, description, hint: "" });
const MIN = 60_000;

test("withResume of [deliver] gives [resume, deliver]", () => {
  expect(withResume([command("deliver")]).map((c) => c.name)).toEqual(["resume", "deliver"]);
});

test("withResume of [resume, deliver] gives one resume, ours, then deliver", () => {
  const list = withResume([command("resume", "Claude's"), command("deliver")]);
  expect(list.map((c) => [c.name, c.description])).toEqual([["resume", "Pick an earlier chat in this folder and continue it"], ["deliver", ""]]);
});

for (const [text, expected] of [["  /resume ", true], ["/resume abc", false], ["/resumes", false], ["resume", false]]) {
  test(`asksResume of '${text}' gives ${expected}`, () => {
    expect(asksResume(text)).toBe(expected);
  });
}

for (const [gap, expected] of [[MIN - 1, "now"], [MIN, "1m"], [60 * MIN - 1, "59m"], [60 * MIN, "1h"], [24 * 60 * MIN - 1, "23h"], [24 * 60 * MIN, "1d"], [3 * 24 * 60 * MIN + MIN, "3d"]]) {
  test(`ago of ${gap}ms gives '${expected}'`, () => {
    expect(ago(1_000_000_000 - gap, 1_000_000_000)).toBe(expected);
  });
}

for (const [at, expected] of [[0, 0], [7, 0], [8, 1], [19, 12]]) {
  test(`firstShown of row ${at} with 8 rows gives ${expected}`, () => {
    expect(firstShown(at, 8)).toBe(expected);
  });
}
