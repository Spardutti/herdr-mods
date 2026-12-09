import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { PATH_SCHEME, imagePaths, linkPaths, linkTarget, pathOf } from "./links.js";

const where = { folder: "/home/me/app", home: "/home/me" };

for (const [text, expected] of [
  ["/etc/hosts", "/etc/hosts"],
  ["~/notes/todo.md", "/home/me/notes/todo.md"],
  ["mods/chat/main.js", "/home/me/app/mods/chat/main.js"],
  ["./src/a.js:42", "/home/me/app/src/a.js"],
  ["C:\\Users\\me\\shot.png", "C:\\Users\\me\\shot.png"],
  ["npm test", null],
  ["main.js", null],
  ["https://example.com/a/b", null],
  ["a/b c", null],
]) {
  test(`pathOf '${text}' gives ${expected}`, () => {
    expect(pathOf(text, where.folder, where.home)).toBe(expected);
  });
}

test("linkPaths turns a path code span into a link and leaves a command alone", () => {
  expect(linkPaths("Edit `src/a.js` then run `npm test`.", where)).toBe("Edit [`src/a.js`](<herdr-path:/home/me/app/src/a.js>) then run `npm test`.");
});

test("linkPaths leaves a fenced code block alone", () => {
  expect(linkPaths("```\ncat `src/a.js`\n```", where)).toBe("```\ncat `src/a.js`\n```");
});

test("linkPaths leaves a path with a space as plain code", () => {
  expect(linkPaths("`/mnt/c/My Files/a.txt`", where)).toBe("`/mnt/c/My Files/a.txt`");
});

test("linkPaths escapes a non-ASCII letter in the path", () => {
  expect(linkPaths("`/home/me/año.md`", where)).toBe("[`/home/me/año.md`](<herdr-path:/home/me/a%C3%B1o.md>)");
});

test("linkTarget of an https link is a web page", () => {
  expect(linkTarget("https://herdr.dev/gallery/")).toEqual({ kind: "web", url: "https://herdr.dev/gallery/" });
});

test("linkTarget of a path link gives the decoded path", () => {
  expect(linkTarget("herdr-path:/home/me/a%C3%B1o.md")).toEqual({ kind: "path", path: "/home/me/año.md" });
});

test("linkTarget of a javascript: link opens nothing", () => {
  expect(linkTarget("javascript:alert(1)")).toEqual({ kind: "none" });
});

test("imagePaths lists each image path a reply names once and skips code blocks and other files", () => {
  const blocks = ["See `assets/a.png` and `assets/a.png`.", "Also `notes.md` and `/tmp/b.JPG`.", "```\n`c.png`\n```"];
  expect(imagePaths(blocks, where)).toEqual(["/home/me/app/assets/a.png", "/tmp/b.JPG"]);
});

test("a clicked .bat path is only shown in Explorer, never run", () => {
  expect(linkTarget(`${PATH_SCHEME}${encodeURI("C:\\Users\\me\\setup.bat")}`)).toEqual({ kind: "reveal", path: "C:\\Users\\me\\setup.bat" });
});

test("a clicked .md path still opens", () => {
  expect(linkTarget(`${PATH_SCHEME}${encodeURI("/home/me/notes.md")}`)).toEqual({ kind: "path", path: "/home/me/notes.md" });
});
