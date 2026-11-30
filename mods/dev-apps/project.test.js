import { test } from "node:test";
import { expect } from "../../test-support/expect.js";

import { mainRootOf, projectName } from './project.js'

test('a checkout is named after the folder that holds its .git', () => {
  expect(projectName('/home/me/projects/ultra-cruceros/ultra-cruceros/.git\n', '/x')).toBe('ultra-cruceros')
})

test('a worktree is named after its main checkout', () => {
  expect(projectName('/home/me/stealthmetrix/shadow-ui-components/.git', '/home/me/shadow-ui-docs-v2')).toBe('shadow-ui-components')
})

test('outside git, the folder name is used', () => {
  expect(projectName(undefined, '/home/me/projects/acomer/')).toBe('acomer')
})

test("mainRootOf gives the main checkout's folder from a worktree's common dir", () => {
  expect([mainRootOf("/home/me/shop/.git\n"), mainRootOf("/srv/shop.git"), mainRootOf(undefined)]).toEqual(["/home/me/shop", undefined, undefined]);
});
