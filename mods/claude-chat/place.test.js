import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { ownPane, parseLayout } from "./place.js";

const chatPane = (id, chat) => ({ id, content: { mod: "claude-chat", props: { chat } } });
const layout = { spaces: [{ tabs: [
  { root: { id: "r1", children: [{ id: "p1", content: { terminal: "t1" } }, chatPane("p2", "aaaa")] } },
  { root: chatPane("p3", "bbbb") },
] }] };

test("ownPane finds chat bbbb's pane on wsl as wsl/p3", () => {
  expect(ownPane(layout, "bbbb", "wsl")).toBe("wsl/p3");
});

test("ownPane finds a chat nested in a split", () => {
  expect(ownPane(layout, "aaaa", "wsl")).toBe("wsl/p2");
});

test("ownPane on this computer has no machine prefix", () => {
  expect(ownPane(layout, "aaaa", null)).toBe("p2");
});

test("ownPane of a chat the layout does not hold yet is null", () => {
  expect(ownPane(layout, "cccc", "wsl")).toBe(null);
});

test("a todos pane with props chat 'aaaa' is not a chat", () => {
  const other = { spaces: [{ tabs: [{ root: { id: "p9", content: { mod: "todos", props: { chat: "aaaa" } } } }] }] };
  expect(ownPane(other, "aaaa", "wsl")).toBe(null);
});

test("parseLayout takes the doc.get answer and skips the hello answer and junk", () => {
  const out = `{"jsonrpc":"2.0","id":1,"result":{}}\nnot json\n{"jsonrpc":"2.0","id":2,"result":{"value":{"spaces":[]},"version":4}}\n`;
  expect(parseLayout(out)).toEqual({ spaces: [] });
});

test("parseLayout of an error answer is null", () => {
  expect(parseLayout(`{"jsonrpc":"2.0","id":2,"error":{"message":"no"}}`)).toBe(null);
});
