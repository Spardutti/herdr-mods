const PROFILE_DIR = /^(Default|Profile \d+)$/;

/** Chrome's profiles from its "Local State" file, as { dir, name }, in folder order. */
export function chromeProfiles(localState) {
  try {
    const cache = JSON.parse(localState ?? "")?.profile?.info_cache ?? {};
    return Object.entries(cache).filter(([dir]) => PROFILE_DIR.test(dir))
      .map(([dir, info]) => ({ dir, name: info?.name || dir })).sort((a, b) => a.dir.localeCompare(b.dir, undefined, { numeric: true }));
  } catch {
    return [];
  }
}

/** The profile a project was switched to; null leaves Chrome on the one used last. */
export function profileOf(profiles, saved) {
  return profiles.find((p) => p.dir === saved) ?? null;
}

/** The profile after `current`, back to the first after the last. */
export function nextProfile(profiles, current) {
  const at = profiles.findIndex((p) => p.dir === current?.dir);
  return profiles[(at + 1) % profiles.length] ?? null;
}
