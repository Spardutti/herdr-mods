import { after, test } from "node:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect } from "../../../test-support/expect.js";
import { MAX_IMAGES, MAX_IMAGE_BYTES, imageBlocks, imageFiles } from "./images.mjs";

const WIN_TMP = "/mnt/c/Windows/Temp";
const PNG = Buffer.from("89504e470d0a1a0a", "hex");

const made = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function imageDir() {
  mkdirSync(WIN_TMP, { recursive: true });
  made.push(mkdtempSync(join(WIN_TMP, "chat-img-")));
  return made.at(-1);
}

test("a png on a Windows drive becomes a base64 image block", () => {
  const path = join(imageDir(), "shot.png");
  writeFileSync(path, PNG);
  expect(imageBlocks([path])).toEqual([{ type: "image", source: { type: "base64", media_type: "image/png", data: PNG.toString("base64") } }]);
});

test("a .JPG file gets the image/jpeg type", () => {
  const path = join(imageDir(), "shot.JPG");
  writeFileSync(path, PNG);
  expect(imageBlocks([path])[0].source.media_type).toBe("image/jpeg");
});

for (const [path, why] of [
  ["/home/u/shot.png", "outside a Windows drive"],
  ["/mnt/c/../../etc/shadow.png", "with .. in it"],
  ["/mnt/c/notes.txt", "not an image"],
  ["/mnt/c/missing-file-xyz.png", "missing"],
]) {
  test(`a path ${why} gives no block`, () => {
    expect(imageBlocks([path])).toEqual([]);
  });
}

test("a file one byte over the limit gives no block, one at the limit does", () => {
  const dir = imageDir();
  writeFileSync(join(dir, "at.png"), Buffer.alloc(MAX_IMAGE_BYTES));
  writeFileSync(join(dir, "over.png"), Buffer.alloc(MAX_IMAGE_BYTES + 1));
  expect(imageBlocks([join(dir, "at.png"), join(dir, "over.png")]).length).toBe(1);
});

test(`more than ${MAX_IMAGES} images keeps the first ${MAX_IMAGES}`, () => {
  const dir = imageDir();
  const paths = Array.from({ length: MAX_IMAGES + 1 }, (_, i) => join(dir, `${i}.png`));
  paths.forEach((p) => writeFileSync(p, PNG));
  expect(imageBlocks(paths).length).toBe(MAX_IMAGES);
});

test("no list gives no blocks", () => {
  expect(imageBlocks(undefined)).toEqual([]);
});

test("imageFiles keeps each sent file's path beside its block", () => {
  const path = join(imageDir(), "kept.png");
  writeFileSync(path, PNG);
  expect(imageFiles([path, "/home/u/x.png"]).map((f) => f.path)).toEqual([path]);
});
