import { test } from "node:test";
import { expect } from "../../test-support/expect.js";

import { SIZES, profileOpen, sizedOpen } from "./browser.js";

test("profileOpen opens the link in the given Chrome profile", () => {
  expect(profileOpen("http://localhost:4321", { dir: "Profile 1", name: "Work" })).toEqual(["-NoProfile", "-Command",
    `Start-Process 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' -ArgumentList '--profile-directory="Profile 1"','http://localhost:4321'`]);
});

test("sizedOpen passes the Chrome profile to the window script", () => {
  const args = sizedOpen("s.ps1", { url: "http://localhost:4321", size: SIZES[1], profile: { dir: "Profile 3", name: "Me" } });

  expect(args).toEqual(["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "s.ps1",
    "-Url", "http://localhost:4321", "-Width", "1920", "-Height", "1080", "-ChromeProfile", "Profile 3"]);
});

test("the sized windows are 1280 by 800 and 1920 by 1080", () => {
  expect(SIZES.map((s) => [s.label, s.width, s.height])).toEqual([["1280", 1280, 800], ["1920", 1920, 1080]]);
});

test("sizedOpen runs the window script with the link and the size, and no profile when there is none", () => {
  const args = sizedOpen("C:/herdr/mods/dev-apps/open-sized.ps1", { url: "http://localhost:4321", size: SIZES[0], profile: null });

  expect(args).toEqual(["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "C:/herdr/mods/dev-apps/open-sized.ps1",
    "-Url", "http://localhost:4321", "-Width", "1280", "-Height", "800"]);
});
