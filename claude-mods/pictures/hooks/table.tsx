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

function drawTable($: EngineInterface, e: RenderInput<'Pane', 'terminal'>, table: Table, room: number) {
  const { Box, Text } = $.ui.resolve(e)
  const cols = widths(table, room)
  const line = cols.reduce((a, b) => a + b, 0) + GAP * (cols.length - 1)
  const row = (cells: string[], index: number, isHeader: boolean) => (
    <Box flexDirection="row" backgroundColor={!isHeader && index % 2 === 1 ? SHADE : undefined}>
      {cells.map((cell, i) => (
        <Box width={cols[i]} marginRight={i < cols.length - 1 ? GAP : 0} justifyContent={JUSTIFY[table.align[i] as Align]}>
          <Text bold={isHeader} color={isHeader ? 'claude' : undefined}>{cell}</Text>
        </Box>
      ))}
    </Box>
  )

  return (
    <Box flexDirection="column" marginY={1}>
      {row(table.header, 0, true)}
      <Text dimColor>{'─'.repeat(line)}</Text>
      {table.rows.map((cells, i) => row(cells, i, false))}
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
  const body = (head ? rest : parts).map(p => (p.kind === 'md' ? <Markdown text={p.text} /> : drawTable($, term, p, room)))

  return (
    <Box flexDirection="column">
      {head}
      <Box flexDirection="column" paddingLeft={2}>
        {body}
      </Box>
    </Box>
  )
}
