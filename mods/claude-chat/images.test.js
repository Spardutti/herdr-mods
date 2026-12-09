import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { MAX_ATTACHED, fileName, previewName, toWslPath, withImages } from "./images.js";

test("toWslPath turns C:\\Users\\me\\shot.png into /mnt/c/Users/me/shot.png", () => {
  expect(toWslPath("C:\\Users\\me\\shot.png")).toBe("/mnt/c/Users/me/shot.png");
});

test("toWslPath keeps a path that is already a WSL path", () => {
  expect(toWslPath("/home/me/shot.png")).toBe("/home/me/shot.png");
});

test("fileName of a Windows path is its last part", () => {
  expect(fileName("C:\\Users\\me\\shot.png")).toBe("shot.png");
});

test("withImages adds image files and skips other files and repeats", () => {
  expect(withImages(["a.png"], ["a.png", "b.JPG", "notes.txt"])).toEqual(["a.png", "b.JPG"]);
});

test(`withImages keeps at most ${MAX_ATTACHED}`, () => {
  const paths = Array.from({ length: MAX_ATTACHED + 1 }, (_, i) => `${i}.png`);
  expect(withImages([], paths)).toEqual(paths.slice(0, MAX_ATTACHED));
});

test("previewName keeps the path's end and its extension", () => {
  expect(previewName("/home/me/app/assets/Hero Shot.PNG")).toBe("_home_me_app_assets_Hero_Shot.png");
});

test("previewName gives different names to the same file name in two folders", () => {
  expect(previewName("/a/x.png") === previewName("/b/x.png")).toBe(false);
});
