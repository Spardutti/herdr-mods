import { test } from "node:test";
import { expect } from "../../../test-support/expect.js";
import { answerDiagram } from "./diagram.mjs";

const COLORS = { bg: "#231d18", fg: "#e2d6c2", accent: "#e0a862" };

async function answer(msg) {
  const told = [];
  await answerDiagram(msg, (e) => told.push(e));
  return told;
}

test("a flowchart comes back as an SVG with plain colors and its size", async () => {
  const [reply] = await answer({ t: "diagram", key: "0a1b2c3d", code: "graph TD\n  A[Start] --> B[Done]", colors: COLORS });
  expect([reply.t, reply.key, /^<svg/.test(reply.svg), /var\(|color-mix|@import|googleapis/.test(reply.svg), reply.width > 0, reply.height > 0])
    .toEqual(["diagram", "0a1b2c3d", true, false, true, true]);
});

test("a diagram that does not parse comes back as an error", async () => {
  expect(await answer({ t: "diagram", key: "0a1b2c3d", code: "this is not a diagram", colors: COLORS })).toEqual([{ t: "diagram", key: "0a1b2c3d", error: true }]);
});

test("a color that is not #rrggbb is refused before drawing", async () => {
  const colors = { ...COLORS, fg: "red;}<script>" };
  expect(await answer({ t: "diagram", key: "0a1b2c3d", code: "graph TD\n  A --> B", colors })).toEqual([{ t: "diagram", key: "0a1b2c3d", error: true }]);
});

test("a key that is not 8 hex characters gets no answer", async () => {
  expect(await answer({ t: "diagram", key: "../x", code: "graph TD\n  A --> B", colors: COLORS })).toEqual([]);
});

test("code of 20000 characters is drawn, 20001 is refused", async () => {
  const pad = (n) => `graph TD\n  A --> B\n%%${"x".repeat(n - 21)}`;
  const [ok] = await answer({ t: "diagram", key: "0a1b2c3d", code: pad(20000), colors: COLORS });
  const [refused] = await answer({ t: "diagram", key: "0a1b2c3d", code: pad(20001), colors: COLORS });
  expect([pad(20000).length, Boolean(ok.svg), refused]).toEqual([20000, true, { t: "diagram", key: "0a1b2c3d", error: true }]);
});
