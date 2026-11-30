export const SIZES = [
  { label: "1280", width: 1280, height: 800 },
  { label: "1920", width: 1920, height: 1080 },
];

export const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

/** chrome.exe arguments that open `url` in `profile`. */
export function profileOpen(url, profile) {
  return [`--profile-directory=${profile.dir}`, url];
}

/** powershell.exe arguments that open `url` in a new Chrome window of `size`, leaving other windows alone. */
export function sizedOpen(script, { url, size, profile }) {
  return ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, "-Url", url, "-Width", String(size.width), "-Height", String(size.height),
    ...(profile ? ["-ChromeProfile", profile.dir] : [])];
}
