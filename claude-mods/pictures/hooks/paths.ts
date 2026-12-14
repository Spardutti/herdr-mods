// A run of path characters ending in a picture extension; ':' is out, so a URL leaves a '//' head.
const PICTURE = /(?<!\\)[^\s"'`()<>[\]{}|,;:*?\\]+\.(?:png|jpe?g|gif|webp|bmp)\b/gi

/** Each distinct local picture path written in `text`, in the order it first appears. */
export function picturePaths(text: string): string[] {
  const found = (text.match(PICTURE) ?? []).filter(p => !p.startsWith('//'))

  return [...new Set(found)]
}

/** Picture paths anywhere in a tool call's input and output. */
export function callPaths(input: unknown, output: unknown): string[] {
  const text = `${JSON.stringify(input ?? '')} ${JSON.stringify(output ?? '').slice(0, 200_000)}`

  return picturePaths(text.replace(/\\[nt]/g, ' '))
}
