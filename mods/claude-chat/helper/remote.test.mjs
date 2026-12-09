import { test } from "node:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect } from "../../../test-support/expect.js";
import { remoteControlRecord, remoteControlWanted } from "./remote.mjs";

function settingsFile(text) {
  const path = join(mkdtempSync(join(tmpdir(), "claude-chat-")), "settings.json");
  writeFileSync(path, text);
  return path;
}

test("remoteControlRecord asks Claude to turn Remote Control on", () => {
  expect(remoteControlRecord()).toEqual({ type: "control_request", request_id: "remote_control", request: { subtype: "remote_control", enabled: true } });
});

test("remoteControlWanted is true when settings say remoteControlAtStartup: true", () => {
  expect(remoteControlWanted(settingsFile('{ "remoteControlAtStartup": true }'))).toBe(true);
});

test("remoteControlWanted is false when the setting is false", () => {
  expect(remoteControlWanted(settingsFile('{ "remoteControlAtStartup": false }'))).toBe(false);
});

test("remoteControlWanted is false with no settings file", () => {
  expect(remoteControlWanted("/nope/settings.json")).toBe(false);
});

test("remoteControlWanted is false when the settings file is not JSON", () => {
  expect(remoteControlWanted(settingsFile("{ broken"))).toBe(false);
});
