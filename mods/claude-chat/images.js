export const MAX_ATTACHED = 5;
export const IMAGE_FILE = /\.(png|jpe?g|gif|webp)$/i;
const DRIVE_PATH = /^([A-Za-z]):[\\/](.*)$/;

/** Where WSL sees a Windows file: C:\a\b.png → /mnt/c/a/b.png; anything else is unchanged. */
export function toWslPath(path) {
  const m = DRIVE_PATH.exec(path);
  return m ? `/mnt/${m[1].toLowerCase()}/${m[2].replaceAll("\\", "/")}` : path;
}

/** The file name at the end of a Windows or Unix path. */
export function fileName(path) {
  return path.split(/[\\/]/).filter(Boolean).at(-1) ?? path;
}

/** The attached list after adding image files: new ones only, at most MAX_ATTACHED in all. */
export function withImages(attached, paths) {
  const fresh = paths.filter((p) => IMAGE_FILE.test(p) && !attached.includes(p));
  return [...attached, ...fresh].slice(0, MAX_ATTACHED);
}

/** A stable file name for a path's preview copy: the path's letters and digits, its end kept, plus its extension. */
export function previewName(path) {
  const ext = IMAGE_FILE.exec(path)?.[0]?.toLowerCase() ?? ".png";
  return `${path.replace(IMAGE_FILE, "").replace(/[^A-Za-z0-9]+/g, "_").slice(-80)}${ext}`;
}
