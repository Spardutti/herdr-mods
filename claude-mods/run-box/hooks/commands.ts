const FENCE = /^\s*(```|~~~)/
const RUN_LINE = /^! (\S.*)$/

/** The commands Claude asks the person to run: lines that start with `! `, outside code fences. */
export function findCommands(text: string): string[] {
  const found: string[] = []
  let isFenced = false
  for (const line of text.split('\n')) {
    if (FENCE.test(line)) isFenced = !isFenced
    const match = isFenced ? null : RUN_LINE.exec(line.trimEnd())
    if (match) found.push(match[1]!)
  }

  return found
}
