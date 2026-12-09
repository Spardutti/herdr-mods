import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { CHAT_ID, parseEntry } from "./entry.js";

test("parseEntry reads port 41234 and its token", () => {
  expect(parseEntry('{"port":41234,"token":"ab12"}')).toEqual({ port: 41234, token: "ab12" });
});

for (const [text, why] of [["", "an empty file"], ['{"port":41', "half a file"], ['{"port":0,"token":"a"}', "port 0"], ['{"port":"41234","token":"a"}', "a port that is text"], ['{"port":41234,"token":""}', "an empty token"], ['{"port":41234}', "no token"]]) {
  test(`parseEntry of ${why} is null`, () => {
    expect(parseEntry(text)).toBe(null);
  });
}

test("CHAT_ID takes 16 hex chars and refuses 15 or a shell word", () => {
  expect([CHAT_ID.test("0123456789abcdef"), CHAT_ID.test("0123456789abcde"), CHAT_ID.test("0123456789abcde;")]).toEqual([true, false, false]);
});
