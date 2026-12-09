import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { commandOf, outputTail, tellTerminalText, tellText, terminalNamed } from "./bang.js";

for (const [block, expected] of [
  ["! hc kill claude-chat-abc", "hc kill claude-chat-abc"],
  ["  ! npm test  ", "npm test"],
  ["!npm test", null],
  ["! ", null],
  ["Run this:\n! npm test", null],
  ["Not a ! command", null],
]) {
  test(`commandOf ${JSON.stringify(block)} gives ${expected}`, () => {
    expect(commandOf(block)).toBe(expected);
  });
}

test("outputTail keeps the last 2 lines and drops trailing blank lines", () => {
  expect(outputTail("a\nb\nc\n\n", 2)).toBe("b\nc");
});

test("tellText shows the command, exit code and output", () => {
  expect(tellText({ command: "ls", code: 0, output: "a.js\n" })).toBe("I ran `ls` (exit 0).\n\n```\na.js\n```");
});

test("tellText says when the command printed nothing", () => {
  expect(tellText({ command: "true", code: 0, output: "" })).toBe("I ran `true` (exit 0). It printed nothing.");
});

test("terminalNamed finds the address of the tab with that name", () => {
  const ls = JSON.stringify({ terminals: [{ address: "t1", where: "app / bash" }, { address: "t10q", where: "herdr-mods / chat-run-ab12" }] });
  expect(terminalNamed(ls, "chat-run-ab12")).toBe("t10q");
});

test("terminalNamed of a name no tab has gives null", () => {
  expect(terminalNamed(JSON.stringify({ terminals: [{ address: "t1", where: "app / chat-run-ab1" }] }), "chat-run-ab12")).toBe(null);
});

test("terminalNamed of output that is not JSON gives null", () => {
  expect(terminalNamed("oops", "x")).toBe(null);
});

test("tellTerminalText shows the command and the end of the screen", () => {
  expect(tellTerminalText({ command: "gh auth login", screen: "Logged in as me\n\n" })).toBe("I ran `gh auth login` in a terminal tab. Its screen ended with:\n\n```\nLogged in as me\n```");
});
