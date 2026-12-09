import { test } from "node:test";
import { expect } from "../../../test-support/expect.js";
import { handleMessage, remember, rememberAsk, sessionToSave } from "./main.mjs";

function fakeChat(asks = new Map()) {
  const sent = [];
  const calls = [];
  let users = 0;
  return {
    sent, calls, asks,
    emit: (e) => sent.push(e),
    nextUserId: () => (users += 1),
    claude: () => ({ say: (text, images) => calls.push(["say", text, images]), answer: (...a) => calls.push(["answer", ...a]) }),
    tell: (e) => calls.push(["tell", e]),
    sessions: () => [{ id: "s1", title: "Login bug", at: 5 }],
    resume: (id) => calls.push(["resume", id]),
  };
}

test("an interrupt message stops Claude and closes every open ask", () => {
  const chat = { ...fakeChat(new Map([["r1", {}], ["r2", {}]])), interrupt: () => chat.calls.push(["interrupt"]) };
  handleMessage({ t: "interrupt" }, chat);
  expect([chat.calls, chat.sent, chat.asks.size]).toEqual([[["interrupt"]], [{ t: "ask_done", id: "r1" }, { t: "ask_done", id: "r2" }], 0]);
});

test("a sessions message tells the mod the saved chats, without keeping them in history", () => {
  const chat = fakeChat();
  handleMessage({ t: "sessions" }, chat);
  expect([chat.calls, chat.sent]).toEqual([[["tell", { t: "sessions", list: [{ id: "s1", title: "Login bug", at: 5 }] }]], []]);
});

test("a resume message passes its id on", () => {
  const chat = fakeChat();
  handleMessage({ t: "resume", id: "s1" }, chat);
  expect(chat.calls).toEqual([["resume", "s1"]]);
});

test("a resume message with no id does nothing", () => {
  const chat = fakeChat();
  handleMessage({ t: "resume", id: 7 }, chat);
  expect(chat.calls).toEqual([]);
});

test("a send message shows the user row, marks busy, and passes the text to Claude", () => {
  const chat = fakeChat();
  handleMessage({ t: "send", text: "fix it" }, chat);
  expect([chat.sent, chat.calls]).toEqual([[{ t: "user", id: "u1", text: "fix it", images: 0, paths: [] }, { t: "busy", busy: true }], [["say", "fix it", []]]]);
});

test("a send of only spaces does nothing", () => {
  const chat = fakeChat();
  handleMessage({ t: "send", text: "   " }, chat);
  expect([chat.sent, chat.calls]).toEqual([[], []]);
});

test("an Always answer for r7 passes the choice and r7's request on, and closes the ask", () => {
  const request = { input: { command: "ls" } };
  const chat = fakeChat(new Map([["r7", request]]));
  handleMessage({ t: "answer", id: "r7", choice: "always" }, chat);
  expect([chat.calls, chat.sent, chat.asks.size]).toEqual([[["answer", "r7", "always", request]], [{ t: "ask_done", id: "r7" }], 0]);
});

test("an answer with allow missing counts as Deny", () => {
  const chat = fakeChat(new Map([["r7", {}]]));
  handleMessage({ t: "answer", id: "r7" }, chat);
  expect(chat.calls).toEqual([["answer", "r7", "deny", {}]]);
});

test("an answer for an ask that is not open does nothing", () => {
  const chat = fakeChat(new Map([["r7", {}]]));
  handleMessage({ t: "answer", id: "r8", allow: true }, chat);
  expect([chat.calls, chat.sent]).toEqual([[], []]);
});

test("a message of an unknown type does nothing", () => {
  const chat = fakeChat();
  handleMessage({ t: "shell", cmd: "rm -rf /" }, chat);
  expect([chat.calls, chat.sent]).toEqual([[], []]);
});

test("rememberAsk keeps a can_use_tool request by its id", () => {
  const asks = new Map();
  const request = { subtype: "can_use_tool", input: { command: "ls" } };
  rememberAsk({ type: "control_request", request_id: "r7", request }, asks);
  expect([...asks]).toEqual([["r7", request]]);
});

test("rememberAsk ignores other control requests", () => {
  const asks = new Map();
  rememberAsk({ type: "control_request", request_id: "r1", request: { subtype: "initialize" } }, asks);
  expect(asks.size).toBe(0);
});

test("remember keeps a growing reply once, at its first place", () => {
  const history = [];
  [{ t: "user", id: "u1", text: "hi" }, { t: "assistant", id: "m1", text: "He" }, { t: "busy", busy: true }, { t: "assistant", id: "m1", text: "Hello" }]
    .forEach((e) => remember(history, e));
  expect(history).toEqual([{ t: "user", id: "u1", text: "hi" }, { t: "assistant", id: "m1", text: "Hello" }, { t: "busy", busy: true }]);
});

test("remember keeps every event that is not a reply, repeats included", () => {
  const history = [];
  [{ t: "busy", busy: true }, { t: "busy", busy: true }, { t: "tool", id: "x", name: "Bash", summary: "Bash: ls" }].forEach((e) => remember(history, e));
  expect(history.length).toBe(3);
});

test("replayTo sends each history event in order, then {t: 'replayed'}", async () => {
  const { replayTo } = await import("./main.mjs");
  const sent = [];
  replayTo((e) => sent.push(e), [{ t: "user", id: "u1" }, { t: "busy", busy: false }]);
  expect(sent).toEqual([{ t: "user", id: "u1" }, { t: "busy", busy: false }, { t: "replayed" }]);
});

test("a send with no text and no usable image does nothing", () => {
  const chat = fakeChat();
  handleMessage({ t: "send", text: "", images: ["/home/u/x.png"] }, chat);
  expect([chat.sent, chat.calls]).toEqual([[], []]);
});

const OLD = "11111111-1111-1111-1111-111111111111";
const NEW = "22222222-2222-2222-2222-222222222222";

test("an init record with a new session id is saved", () => {
  expect(sessionToSave({ type: "system", subtype: "init", session_id: NEW }, OLD, null)).toBe(NEW);
});

test("after a /clear, a record still on the old session is not saved", () => {
  expect(sessionToSave({ type: "system", subtype: "background_tasks_changed", session_id: OLD }, null, OLD)).toBe(null);
});

test("after a /clear, the first record on a new session is saved", () => {
  expect(sessionToSave({ type: "system", subtype: "hook_started", session_id: NEW }, null, OLD)).toBe(NEW);
});

test("without a /clear, a non-init record never changes the session", () => {
  expect(sessionToSave({ type: "system", subtype: "hook_started", session_id: NEW }, OLD, null)).toBe(null);
});
