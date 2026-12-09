import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { MENU_ROWS, SlashMenu, pickedText, slashMatches } from "./slash.js";

const commands = (...names) => names.map((name) => ({ name, description: "", hint: "" }));
const names = (list) => list.map((c) => c.name);

test("'/pl' over [deliver, simplify, plan-feature] gives [plan-feature, simplify]: deliver is left out", () => {
  expect(names(slashMatches("/pl", commands("deliver", "simplify", "plan-feature")))).toEqual(["plan-feature", "simplify"]);
});

test("'/' over [deliver, plan-feature] gives both, in Claude's order", () => {
  expect(names(slashMatches("/", commands("deliver", "plan-feature")))).toEqual(["deliver", "plan-feature"]);
});

test("'/in' over [spardutti-skills:install, init] gives [init, spardutti-skills:install]: prefix first", () => {
  expect(names(slashMatches("/in", commands("spardutti-skills:install", "init")))).toEqual(["init", "spardutti-skills:install"]);
});

test("'/PL' matches plan-feature: case does not matter", () => {
  expect(names(slashMatches("/PL", commands("plan-feature")))).toEqual(["plan-feature"]);
});

test("'/plan-feature add x' gives []: a space ends the menu", () => {
  expect(slashMatches("/plan-feature add x", commands("plan-feature"))).toEqual([]);
});

test("'hi /pl' gives []: the slash must come first", () => {
  expect(slashMatches("hi /pl", commands("plan-feature"))).toEqual([]);
});

test("'/zzz' gives []", () => {
  expect(slashMatches("/zzz", commands("deliver"))).toEqual([]);
});

test("'/' over 8 commands gives 8; over 9 gives 8", () => {
  const nine = commands("a", "b", "c", "d", "e", "f", "g", "h", "i");
  expect([slashMatches("/", nine.slice(0, MENU_ROWS)).length, slashMatches("/", nine).length]).toEqual([8, 8]);
});

test("pickedText('deliver') is '/deliver '", () => {
  expect(pickedText("deliver")).toBe("/deliver ");
});

test("SlashMenu.move(1, 3) from at 2 stays 2; move(-1, 3) from 0 stays 0", () => {
  const menu = new SlashMenu();
  menu.at = 2;
  menu.move(1, 3);
  const top = new SlashMenu();
  top.move(-1, 3);
  expect([menu.at, top.at]).toEqual([2, 0]);
});

test("SlashMenu.move(1, 3) from at 0 goes to 1", () => {
  const menu = new SlashMenu();
  menu.move(1, 3);
  expect(menu.at).toBe(1);
});

test("after close('/pl'), shown('/pl') is [] and shown('/pla') matches again", () => {
  const menu = new SlashMenu();
  menu.close("/pl");
  const list = commands("plan-feature");
  expect([menu.shown("/pl", list).length, names(menu.shown("/pla", list))]).toEqual([0, ["plan-feature"]]);
});

test("shown clamps at 5 to 0 when only 1 command matches", () => {
  const menu = new SlashMenu();
  menu.at = 5;
  menu.shown("/de", commands("deliver"));
  expect(menu.at).toBe(0);
});
