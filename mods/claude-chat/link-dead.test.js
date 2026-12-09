import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { SILENCE_MS, linkDead } from "./link-dead.js";

const NOW = 1_000_000;

for (const [phase, heard, expected] of [
  ["ready", NOW - SILENCE_MS, false],
  ["ready", NOW - SILENCE_MS - 1, true],
  ["gone", NOW, true],
  ["failed", NOW, true],
  ["starting", NOW - SILENCE_MS - 1, false],
  ["bad", NOW - SILENCE_MS - 1, false],
]) {
  test(`linkDead of ${phase}, heard ${NOW - heard}ms ago, gives ${expected}`, () => {
    expect(linkDead({ phase, heard }, NOW)).toBe(expected);
  });
}
