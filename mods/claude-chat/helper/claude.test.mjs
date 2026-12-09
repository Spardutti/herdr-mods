import { test } from "node:test";
import { chmodSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect } from "../../../test-support/expect.js";
import { CLAUDE_ARGS, answerRecord, lineSplitter, startClaude, userRecord, interruptRecord } from "./claude.mjs";
import { commandsRecord } from "./commands.mjs";
import { remoteControlRecord } from "./remote.mjs";

test("CLAUDE_ARGS never contains a permission bypass flag", () => {
  const risky = CLAUDE_ARGS.filter((a) => /dangerously|bypass|allowedTools|skip-permissions/i.test(a));
  expect([risky, CLAUDE_ARGS[CLAUDE_ARGS.indexOf("--permission-mode") + 1]]).toEqual([[], "auto"]);
});

test("userRecord('hi') is a user message with one text block 'hi'", () => {
  expect(userRecord("hi")).toEqual({ type: "user", message: { role: "user", content: [{ type: "text", text: "hi" }] }, parent_tool_use_id: null });
});

test("answerRecord('r7', 'allow', request) allows r7 with updatedInput {command:'ls'}", () => {
  expect(answerRecord("r7", "allow", { input: { command: "ls" } })).toEqual({
    type: "control_response", response: { subtype: "success", request_id: "r7", response: { behavior: "allow", updatedInput: { command: "ls" } } },
  });
});

test("answerRecord('r7', 'deny', request) denies r7 with message 'The user denied this.'", () => {
  expect(answerRecord("r7", "deny", { input: {} }).response.response).toEqual({ behavior: "deny", message: "The user denied this." });
});

test("answerRecord with an unknown choice denies", () => {
  expect(answerRecord("r7", "maybe", { input: {} }).response.response.behavior).toBe("deny");
});

test("answerRecord 'always' keeps the CLI's rule suggestions and drops a mode switch", () => {
  const rule = { type: "addRules", rules: [{ toolName: "Bash", ruleContent: "ls" }], behavior: "allow", destination: "localSettings" };
  const request = { input: { command: "ls" }, permission_suggestions: [rule, { type: "setMode", mode: "acceptEdits" }] };
  expect(answerRecord("r7", "always", request).response.response).toEqual({ behavior: "allow", updatedInput: { command: "ls" }, updatedPermissions: [rule] });
});

test("lineSplitter joins a line split across chunks and skips blank lines", () => {
  const lines = [];
  const feed = lineSplitter((l) => lines.push(l));
  feed('{"a":');
  feed('1}\n\n{"b":2}\n{"c"');
  expect(lines).toEqual(['{"a":1}', '{"b":2}']);
});

function fakeClaude(script) {
  const dir = mkdtempSync(join(tmpdir(), "claude-chat-"));
  const path = join(dir, "claude");
  writeFileSync(path, `#!/bin/sh\n${script}\n`);
  chmodSync(path, 0o755);
  return path;
}

test("startClaude passes JSON lines to onRecord, skips other lines, and reports the exit code", async () => {
  const command = fakeClaude(`read asked; read line; echo "not json"; echo "$line"; exit 3`);
  const records = [];
  const exit = await new Promise((ok) => {
    const c = startClaude({ cwd: tmpdir(), command, onRecord: (r) => records.push(r), onExit: ok });
    c.say("ping");
  });
  expect([records, exit.code]).toEqual([[userRecord("ping")], 3]);
});

test("startClaude asks for the command list before anything else", async () => {
  const command = fakeClaude(`read line; echo "$line"`);
  const records = [];
  await new Promise((ok) => startClaude({ cwd: tmpdir(), command, onRecord: (r) => records.push(r), onExit: ok }));
  expect(records).toEqual([commandsRecord()]);
});

test("startClaude with remoteControl asks for it right after the command list", async () => {
  const command = fakeClaude(`read one; read two; echo "$one"; echo "$two"`);
  const records = [];
  await new Promise((ok) => startClaude({ cwd: tmpdir(), command, remoteControl: true, onRecord: (r) => records.push(r), onExit: ok }));
  expect(records).toEqual([commandsRecord(), remoteControlRecord()]);
});

test("startClaude reports a missing program through onExit", async () => {
  const exit = await new Promise((ok) => startClaude({ cwd: tmpdir(), command: "/nope/claude", onRecord: () => {}, onExit: ok }));
  expect(exit.code).toBe(null);
});

test("interruptRecord asks Claude to stop with an interrupt control request", () => {
  expect(interruptRecord()).toEqual({ type: "control_request", request_id: "interrupt", request: { subtype: "interrupt" } });
});

test("userRecord with no text and one image sends only the image block", () => {
  const image = { type: "image", source: { type: "base64", media_type: "image/png", data: "AA==" } };
  expect(userRecord("", [image]).message.content).toEqual([image]);
});

test("startClaude hides the helper's Herdr terminal id from Claude", async () => {
  process.env.HC_TERMINAL_ID = "t42";
  const command = fakeClaude(`read asked; echo "{\\"id\\":\\"\${HC_TERMINAL_ID:-none}\\"}"`);
  const records = [];
  await new Promise((ok) => startClaude({ cwd: tmpdir(), command, onRecord: (r) => records.push(r), onExit: ok }));
  delete process.env.HC_TERMINAL_ID;
  expect(records).toEqual([{ id: "none" }]);
});
