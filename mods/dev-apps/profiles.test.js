import { test } from "node:test";
import { expect } from "../../test-support/expect.js";

import { chromeProfiles, nextProfile, profileOf } from "./profiles.js";

const LOCAL_STATE = JSON.stringify({ profile: { info_cache: {
  "Profile 3": { name: "Spardutti" },
  Default: { name: "Damian" },
  "Profile 1": { name: "itcrowdarg.com" },
} } });
const PROFILES = chromeProfiles(LOCAL_STATE);

test("chromeProfiles lists each profile folder with its name, in folder order", () => {
  expect(PROFILES).toEqual([
    { dir: "Default", name: "Damian" },
    { dir: "Profile 1", name: "itcrowdarg.com" },
    { dir: "Profile 3", name: "Spardutti" },
  ]);
});

test("chromeProfiles returns no profiles when the file is missing or broken", () => {
  expect([chromeProfiles(null), chromeProfiles("{oops")]).toEqual([[], []]);
});

test("chromeProfiles skips a folder that is not Default or Profile <n>", () => {
  const text = JSON.stringify({ profile: { info_cache: { "x\" --evil": { name: "Bad" }, Default: { name: "Damian" } } } });

  expect(chromeProfiles(text)).toEqual([{ dir: "Default", name: "Damian" }]);
});

test("chromeProfiles names a profile by its folder when Chrome gives no name", () => {
  expect(chromeProfiles(JSON.stringify({ profile: { info_cache: { "Profile 2": {} } } }))).toEqual([{ dir: "Profile 2", name: "Profile 2" }]);
});

test("profileOf gives no profile when Chrome has none", () => {
  expect(profileOf([], "Default")).toEqual(null);
});

test("profileOf picks the saved profile", () => {
  expect(profileOf(PROFILES, "Profile 3")).toEqual({ dir: "Profile 3", name: "Spardutti" });
});

test("profileOf gives no profile when nothing was saved, so Chrome uses the one used last", () => {
  expect(profileOf(PROFILES, null)).toEqual(null);
});

test("profileOf gives no profile when the saved one is gone", () => {
  expect(profileOf(PROFILES, "Profile 9")).toEqual(null);
});

test("chromeProfiles puts Profile 2 before Profile 10", () => {
  const text = JSON.stringify({ profile: { info_cache: { "Profile 10": { name: "Ten" }, "Profile 2": { name: "Two" } } } });

  expect(chromeProfiles(text).map((p) => p.dir)).toEqual(["Profile 2", "Profile 10"]);
});

test("nextProfile starts at the first profile when none is chosen", () => {
  expect(nextProfile(PROFILES, null)).toEqual({ dir: "Default", name: "Damian" });
});

test("nextProfile moves to the next profile", () => {
  expect(nextProfile(PROFILES, PROFILES[0])).toEqual({ dir: "Profile 1", name: "itcrowdarg.com" });
});

test("nextProfile goes back to the first after the last", () => {
  expect(nextProfile(PROFILES, PROFILES[2])).toEqual({ dir: "Default", name: "Damian" });
});
