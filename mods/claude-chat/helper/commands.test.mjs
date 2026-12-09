import { test } from "node:test";
import { expect } from "../../../test-support/expect.js";
import { commandsEvent, commandsRecord } from "./commands.mjs";

const answer = (commands, requestId = "commands") => ({
  type: "control_response",
  response: { subtype: "success", request_id: requestId, response: commands === undefined ? {} : { commands } },
});

test("commandsRecord() is {type: 'control_request', request_id: 'commands', request: {subtype: 'initialize'}}", () => {
  expect(commandsRecord()).toEqual({ type: "control_request", request_id: "commands", request: { subtype: "initialize" } });
});

test("a response with deliver 'Ship it (user)' gives {name: 'deliver', description: 'Ship it', hint: '[pr]'}", () => {
  const event = commandsEvent(answer([{ name: "deliver", description: "Ship it (user)", descriptionEnding: " (user)", argumentHint: "[pr]" }]));
  expect(event).toEqual({ t: "commands", list: [{ name: "deliver", description: "Ship it", hint: "[pr]" }] });
});

test("a description that does not end in its descriptionEnding stays whole", () => {
  const event = commandsEvent(answer([{ name: "x", description: "Ship it", descriptionEnding: " (user)" }]));
  expect(event.list).toEqual([{ name: "x", description: "Ship it", hint: "" }]);
});

test("a control_response with request_id 'other' gives null", () => {
  expect(commandsEvent(answer([{ name: "deliver" }], "other"))).toBe(null);
});

test("an assistant record gives null", () => {
  expect(commandsEvent({ type: "assistant", response: { request_id: "commands" } })).toBe(null);
});

test("a response with no commands field gives {t: 'commands', list: []}", () => {
  expect(commandsEvent(answer(undefined))).toEqual({ t: "commands", list: [] });
});

test("a command with no name is dropped; one with no description gets ''", () => {
  expect(commandsEvent(answer([{ description: "nameless" }, { name: "init" }])).list).toEqual([{ name: "init", description: "", hint: "" }]);
});
