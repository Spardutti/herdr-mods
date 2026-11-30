export const SIZES = [
  { label: "1280", width: 1280, height: 800 },
  { label: "1920", width: 1920, height: 1080 },
];

/** powershell.exe arguments that start Chrome on `url` in `profile`, outside Herdr's call so it outlives it. */
export function profileOpen(url, profile) {
  return ["-NoProfile", "-Command", `Start-Process '${CHROME}' -ArgumentList '--profile-directory="${profile.dir}"','${url}'`];
}

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

/** powershell.exe arguments that open `url` in a new Chrome window of `size`, leaving other windows alone. */
export function sizedOpen(script, { url, size, profile }) {
  return ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, "-Url", url, "-Width", String(size.width), "-Height", String(size.height),
    ...(profile ? ["-ChromeProfile", profile.dir] : [])];
}
