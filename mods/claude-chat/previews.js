import { appHome, exec, openOverlay } from "herdr";
import { mkdir, readFile, writeFile } from "fs/promises";
import { previewName, toWslPath } from "./images.js";
import { fitted } from "./diagram.js";

export const PREVIEW_DIR = "claude-chat-images";
const COPY = 'mkdir -p "$1" && cp -- "$2" "$1/$3"';

/** The path `image()` shows for an image once its preview copy is ready; asks for the copy the first time. */
export function previewPath(chat, path) {
  const state = chat.previews.get(path);
  if (state === "ready") return `${PREVIEW_DIR}/${previewName(path)}`;
  if (state === undefined) chat.wantPreview.add(path);
  return null;
}

async function copyOnMachine(path, machine) {
  const dir = await exec("wslpath", ["-u", `${appHome()}\\${PREVIEW_DIR}`], { on: machine }).catch(() => null);
  if (dir?.code !== 0) return false;
  const r = await exec("sh", ["-c", COPY, "sh", dir.stdout.trim(), toWslPath(path), previewName(path)], { on: machine }).catch(() => null);
  return r?.code === 0;
}

async function copyHere(path) {
  const dir = `${appHome()}/${PREVIEW_DIR}`;
  await mkdir(dir, { recursive: true });
  await writeFile(`${dir}/${previewName(path)}`, await readFile(path));
  return true;
}

const DIAGRAM_KEY = /^[0-9a-f]{8}$/;

/** Saves a diagram the helper drew where `image()` can load it, then redraws; a failed one stays code. */
export function saveDiagram(chat, { key, svg, width, height }, cx) {
  if (!DIAGRAM_KEY.test(key ?? "")) return;
  chat.diagrams ??= new Map();
  if (!svg || !(width > 0) || !(height > 0)) return void chat.diagrams.set(key, { failed: true });
  cx.spawn(async (cx) => {
    const name = `diagram-${key}.svg`;
    const saved = await mkdir(`${appHome()}/${PREVIEW_DIR}`, { recursive: true })
      .then(() => writeFile(`${appHome()}/${PREVIEW_DIR}/${name}`, svg)).then(() => true, () => false);
    chat.diagrams.set(key, saved ? { path: `${PREVIEW_DIR}/${name}`, ...fitted(width, height) } : { failed: true });
    cx.notify();
  });
}

/** Opens a saved diagram ({path, w, h}) big, in the diagram-view pop-up. */
export function openDiagram(picture) {
  openOverlay({ mod: "diagram-view", kind: "dialog", width: 0.9, height: 0.9, props: picture });
}

/** Copies each image asked for into the app's folder, where `image()` can load it, then redraws. */
export function copyWanted(chat, cx) {
  for (const path of chat.wantPreview) {
    chat.previews.set(path, "copying");
    cx.spawn(async (cx) => {
      const ok = await (chat.where.machine ? copyOnMachine(path, chat.where.machine) : copyHere(path)).catch(() => false);
      chat.previews.set(path, ok ? "ready" : "failed");
      cx.notify();
    });
  }
  chat.wantPreview.clear();
}
