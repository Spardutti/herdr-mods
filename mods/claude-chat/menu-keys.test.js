import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { openPicker, NOT_CONNECTED } from "./menu-keys.js";

function fakeChat(link) {
  return { link, input: { set_value: () => {} }, state: { busy: false, asks: [] }, picker: { at: 0 }, picking: false };
}

test("/resume with no connection says so instead of opening the picker", () => {
  const chat = fakeChat(null);
  openPicker(chat, { notify: () => {} });
  expect([chat.picking, chat.state.error]).toEqual([false, NOT_CONNECTED]);
});
