import { test } from "node:test";
import { expect } from "../../../test-support/expect.js";
import { holdsChat, parseLayout } from "./layout.mjs";

const chat = (chatId) => ({ id: "p1", content: { mod: "claude-chat", props: { chat: chatId } } });
const layoutWith = (root) => ({ spaces: [{ tabs: [{ root: { id: "p0", content: { terminal: "t1" } } }, { root }] }] });

test("holdsChat finds chat aaaa nested in a split", () => {
  expect(holdsChat(layoutWith({ id: "r", children: [{ id: "x" }, chat("aaaa")] }), "aaaa")).toBe(true);
});

test("holdsChat is false once the chat's pane is gone", () => {
  expect(holdsChat(layoutWith(chat("bbbb")), "aaaa")).toBe(false);
});

test("holdsChat ignores another mod whose props name the same chat", () => {
  const other = { id: "p2", content: { mod: "todos", props: { chat: "aaaa" } } };
  expect(holdsChat(layoutWith(other), "aaaa")).toBe(false);
});

test("holdsChat of no layout is false", () => {
  expect(holdsChat(null, "aaaa")).toBe(false);
});

test("parseLayout takes the doc.get answer", () => {
  expect(parseLayout('{"id":1,"result":{}}\nnoise\n{"id":2,"result":{"value":{"spaces":[]}}}\n')).toEqual({ spaces: [] });
});
