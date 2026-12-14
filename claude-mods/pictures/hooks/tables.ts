export type Align = 'left' | 'right' | 'center'
export type Table = { kind: 'table'; header: string[]; align: Align[]; rows: string[][] }
export type Segment = { kind: 'md'; text: string } | Table

const SEPARATOR = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/
const FENCE = /^\s*(```|~~~)/

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/(?<!\\)\|/)
    .map(c => c.trim().replace(/\\\|/g, '|').replace(/\*\*|__|`/g, ''))

const alignOf = (cell: string): Align =>
  cell.startsWith(':') && cell.endsWith(':') ? 'center' : cell.endsWith(':') ? 'right' : 'left'

function readTable(lines: string[], at: number): { table: Table; end: number } | null {
  const head = lines[at] ?? ''
  const sep = lines[at + 1] ?? ''
  if (!head.includes('|') || !sep.includes('|') || !SEPARATOR.test(sep)) return null
  const header = cells(head)
  if (cells(sep).length !== header.length) return null
  const width = header.length
  const fill = (row: string[]) => Array.from({ length: width }, (_, i) => row[i] ?? '')
  let end = at + 2
  const rows: string[][] = []
  while (end < lines.length && lines[end]!.includes('|') && lines[end]!.trim() !== '') rows.push(fill(cells(lines[end++]!)))

  return { table: { kind: 'table', header, align: fill(cells(sep)).map(alignOf), rows }, end }
}

/** The markdown split into plain runs and the GFM tables between them; tables in code fences stay plain. */
export function splitTables(text: string): Segment[] {
  const lines = text.split('\n')
  const out: Segment[] = []
  let plain: string[] = []
  let isFenced = false
  const flush = () => {
    if (plain.join('').trim() !== '') out.push({ kind: 'md', text: plain.join('\n') })
    plain = []
  }
  for (let i = 0; i < lines.length; i++) {
    if (FENCE.test(lines[i]!)) isFenced = !isFenced
    const found = isFenced ? null : readTable(lines, i)
    if (!found) {
      plain.push(lines[i]!)
      continue
    }
    flush()
    out.push(found.table)
    i = found.end - 1
  }
  flush()

  return out
}
