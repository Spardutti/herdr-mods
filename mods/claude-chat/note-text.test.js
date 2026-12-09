import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { plainNote } from "./note-text.js";

test("plainNote drops bold and code marks", () => {
  expect(plainNote("**Fixed** the `start.js` file.")).toBe("Fixed the start.js file.");
});

test("plainNote squeezes many blank lines into one and trims the ends", () => {
  expect(plainNote("\nOne.\n\n\n\nTwo.\n")).toBe("One.\n\nTwo.");
});
