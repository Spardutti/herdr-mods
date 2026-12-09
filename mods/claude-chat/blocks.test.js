import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { MESSAGE_BREAK, joinPlain, mermaidCode, splitBlocks, turnBlocks } from "./blocks.js";

test("two paragraphs split at the blank line", () => {
  expect(splitBlocks("First line\nstill first.\n\nSecond.")).toEqual(["First line\nstill first.", "Second."]);
});

test("a fenced code block with a blank line inside stays one block", () => {
  expect(splitBlocks("Intro.\n\n```js\na();\n\nb();\n```\n\nAfter.")).toEqual(["Intro.", "```js\na();\n\nb();\n```", "After."]);
});

test("a tilde fence is not closed by backticks", () => {
  expect(splitBlocks("~~~\n```\n\nx\n~~~")).toEqual(["~~~\n```\n\nx\n~~~"]);
});

test("a code block still being written keeps everything after it", () => {
  expect(splitBlocks("Intro.\n\n```\na();\n\nb();")).toEqual(["Intro.", "```\na();\n\nb();"]);
});

test("many blank lines and blank ends give no empty blocks", () => {
  expect(splitBlocks("\n\nA\n\n\n\nB\n\n")).toEqual(["A", "B"]);
});

test("a tight list stays one block", () => {
  expect(splitBlocks("1. one\n2. two\n3. three")).toEqual(["1. one\n2. two\n3. three"]);
});

test("an empty answer gives no blocks", () => {
  expect(splitBlocks("")).toEqual([]);
});

test("mermaidCode takes the code out of a ```mermaid block", () => {
  expect(mermaidCode("```mermaid\ngraph TD\n  A --> B\n```")).toBe("graph TD\n  A --> B");
});

test("mermaidCode of another fenced block is null", () => {
  expect([mermaidCode("```js\nx()\n```"), mermaidCode("text ```mermaid")]).toEqual([null, null]);
});

test("a fence right under a line of text, with no blank line, gets its own block", () => {
  expect(splitBlocks("**Today:**\n```mermaid\nA --> B\n```\nAfter it.")).toEqual(["**Today:**", "```mermaid\nA --> B\n```", "After it."]);
});

test("joinPlain joins the plain blocks between special ones and keeps each one's first index", () => {
  const special = (text) => text.startsWith("$");
  expect(joinPlain(["a", "b", "$ ls", "c", "d"], special)).toEqual([{ text: "a\n\nb", at: 0 }, { text: "$ ls", at: 2 }, { text: "c\n\nd", at: 3 }]);
});

test("joinPlain keeps two special blocks in a row apart", () => {
  const special = (text) => text.startsWith("$");
  expect(joinPlain(["$ a", "$ b"], special)).toEqual([{ text: "$ a", at: 0 }, { text: "$ b", at: 1 }]);
});

test("turnBlocks keeps a reply's unclosed fence from swallowing the next reply", () => {
  expect(turnBlocks(["```js\nx()", "! ls"])).toEqual(["```js\nx()\n```", MESSAGE_BREAK, "! ls"]);
});

test("turnBlocks puts one line only before the last message, and none for a single one", () => {
  expect([turnBlocks(["Note one.", "Note two.", "Answer."]), turnBlocks(["Only."])]).toEqual([["Note one.", "Note two.", MESSAGE_BREAK, "Answer."], ["Only."]]);
});

const special = (text) => text.startsWith("! ") || text.startsWith("```mermaid");
const cardAt = (texts) => joinPlain(turnBlocks(texts), special).find((p) => p.text === "! ls").at;

test("a command card keeps its index when Claude sends one more message", () => {
  expect([cardAt(["Try this:", "! ls"]), cardAt(["Try this:", "! ls", "Done."])]).toEqual([1, 1]);
});

test("turnBlocks adds no line before a blank last message", () => {
  expect(turnBlocks(["Answer.", "\n"])).toEqual(["Answer."]);
});

test("an unclosed code block in a note is closed, so the answer after it stays text", () => {
  const parts = joinPlain(turnBlocks(["```js\nx()", "Answer."]), special);
  expect(parts.map((p) => p.text)).toEqual(["```js\nx()\n```\n\n---\n\nAnswer."]);
});
