import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { warmTheme } from "./look.js";

test("warmTheme replaces the app's background and keeps colours the chat does not set", () => {
  const t = warmTheme({ background: "#000000", ansi1: "#ff0000" });
  expect([t.background, t.ansi1]).toEqual(["#231d18", "#ff0000"]);
});
