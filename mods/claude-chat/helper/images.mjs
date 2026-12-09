import { readFileSync, statSync } from "node:fs";

export const MAX_IMAGES = 5;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const TYPES = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp" };
// Only image files on a Windows drive seen from WSL, with no ".." to climb out.
const ALLOWED = /^\/mnt\/[a-z]\/(?!.*\.\.)[^\0]+\.(png|jpe?g|gif|webp)$/i;

function block(path) {
  const type = TYPES[ALLOWED.exec(path)?.[1]?.toLowerCase()];
  if (!type) return [];
  try {
    if (statSync(path).size > MAX_IMAGE_BYTES) return [];
    return [{ path, block: { type: "image", source: { type: "base64", media_type: type, data: readFileSync(path).toString("base64") } } }];
  } catch {
    return [];
  }
}

/** The attached files that can be sent, each with its Claude image block: allowed image paths only, at most MAX_IMAGES, each under MAX_IMAGE_BYTES. */
export function imageFiles(paths) {
  const list = Array.isArray(paths) ? paths.filter((p) => typeof p === "string") : [];
  return list.slice(0, MAX_IMAGES).flatMap(block);
}

export function imageBlocks(paths) {
  return imageFiles(paths).map((f) => f.block);
}
