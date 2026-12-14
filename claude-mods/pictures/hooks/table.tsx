import type { EngineInterface, RenderElement, RenderInput } from 'claude-code'

import { splitTables } from './tables'
import type { Align, Table } from './tables'

const GAP = 10
const SHADE = '#24242a'
const JUSTIFY = { left: 'flex-start', right: 'flex-end', center: 'center' } as const

/** Column widths that fit `room`, shrinking the widest column first, none under 6. */
export function widths(table: Table, room: number): number[] {
  const all = [table.header, ...table.rows]
  const out = table.header.map((_, i) => Math.max(1, ...all.map(r => (r[i] ?? '').length)))
  const total = () => out.reduce((a, b) => a + b, 0) + GAP * (out.length - 1)
  while (total() > room) {
    const widest = out.indexOf(Math.max(...out))
    if (out[widest]! <= 6) break
    out[widest]! -= 1
  }

  return out
}

const HEADER = { bold: true, color: 'claude' } as const
type Look = { bold?: boolean; color?: 'claude' }
type Terminal = RenderInput<'Pane', 'terminal'>
type Placed = { table: Table; room: number }

function drawTable($: EngineInterface, e: Terminal, placed: Placed) {
  const { table, room } = placed
  const { Box, Text } = $.ui.resolve(e)
  const cols = widths(table, room)
  const line = cols.reduce((a, b) => a + b, 0) + GAP * (cols.length - 1)
  const row = (cells: string[], look: Look, background?: string) => (
    <Box flexDirection="row" backgroundColor={background}>
      {cells.map((cell, i) => (
        <Box width={cols[i]} marginRight={i < cols.length - 1 ? GAP : 0} justifyContent={JUSTIFY[table.align[i] as Align]}>
          <Text {...look}>{cell}</Text>
        </Box>
      ))}
    </Box>
  )

  return (
    <Box flexDirection="column" marginY={1}>
      {row(table.header, HEADER)}
      <Text dimColor>{'─'.repeat(line)}</Text>
      {table.rows.map((cells, i) => row(cells, {}, i % 2 === 1 ? SHADE : undefined))}
    </Box>
  )
}

/** A reply block with its tables drawn clean, or null when it holds none. */
export async function withTables($: EngineInterface, e: RenderInput<'AssistantMessage'>, next: (e: RenderInput<'AssistantMessage'>) => Promise<RenderElement>) {
  const parts = e.surface === 'terminal' ? splitTables(e.props.text) : []
  if (!parts.some(p => p.kind === 'table')) return null
  const term = e as unknown as RenderInput<'Pane', 'terminal'>
  const { Box, Markdown } = $.ui.resolve(term)
  const room = Math.max(20, (e.viewport?.columns ?? 80) - 4)
  const [first, ...rest] = parts
  const head = first?.kind === 'md' ? await next({ ...e, props: { ...e.props, text: first.text } }) : null
  const body = (head ? rest : parts).map(p => (p.kind === 'md' ? <Markdown text={p.text} /> : drawTable($, term, { table: p, room })))

  return (
    <Box flexDirection="column">
      {head}
      <Box flexDirection="column" paddingLeft={2}>
        {body}
      </Box>
    </Box>
  )
}
