import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { DIAGRAM_COLORS, MAX_DIAGRAM_WIDTH, diagramFor, diagramKey, fitted } from "./diagram.js";

function fakeChat(phase = "ready") {
  const sent = [];
  return { sent, phase, link: { send: (m) => sent.push(m) } };
}

test("diagramKey of 'graph TD' is its 8-hex FNV-1a hash", () => {
  expect([diagramKey("graph TD"), diagramKey("")]).toEqual(["01e9dde5", "811c9dc5"]);
});

test("a diagram exactly MAX_DIAGRAM_WIDTH wide keeps its size", () => {
  expect(fitted(MAX_DIAGRAM_WIDTH, 300)).toEqual({ w: MAX_DIAGRAM_WIDTH, h: 300 });
});

test("a diagram twice MAX_DIAGRAM_WIDTH wide is halved", () => {
  expect(fitted(MAX_DIAGRAM_WIDTH * 2, 301)).toEqual({ w: MAX_DIAGRAM_WIDTH, h: 151 });
});

test("the first look at a diagram asks the helper once and shows nothing yet", () => {
  const chat = fakeChat();
  const shown = [diagramFor(chat, "graph TD"), diagramFor(chat, "graph TD")];
  expect([shown, chat.sent]).toEqual([[null, null], [{ t: "diagram", key: "01e9dde5", code: "graph TD", colors: DIAGRAM_COLORS }]]);
});

test("a saved diagram is shown from its path", () => {
  const chat = { ...fakeChat(), diagrams: new Map([["01e9dde5", { path: "claude-chat-images/diagram-01e9dde5.svg", w: 200, h: 100 }]]) };
  expect([diagramFor(chat, "graph TD"), chat.sent]).toEqual([{ path: "claude-chat-images/diagram-01e9dde5.svg", w: 200, h: 100 }, []]);
});

test("a chat that is not connected does not ask yet", () => {
  const chat = fakeChat("starting");
  expect([diagramFor(chat, "graph TD"), chat.sent, chat.diagrams?.size ?? 0]).toEqual([null, [], 0]);
});

test("a diagram asked on a link that then dropped is asked again on the new link", () => {
  const chat = fakeChat();
  diagramFor(chat, "graph TD");
  chat.link = { send: (m) => chat.sent.push(m) };
  diagramFor(chat, "graph TD");
  expect(chat.sent.length).toBe(2);
});
