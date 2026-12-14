import { atom, read, update } from 'claude-code'
import type { EngineInterface, RenderInput } from 'claude-code'

import { fit } from './fit'
import { load } from './pictures'

type Engine = EngineInterface

export const PANE = 'picture'
export const viewing = atom({ plugin: 'pictures', key: 'viewing' } as const, null as string | null)

const THUMB_SIDE = 480
const FULL_SIDE = 2000
const MAX_SHOWN = 4
const TREE_BYTES = 1_800_000

const nameOf = (path: string) => path.split('/').pop() ?? path

async function openFull($: Engine, path: string) {
  await update($, viewing, () => path)
  await $.ui.open({ id: PANE, title: nameOf(path), placement: 'full', focus: true, closeOnEscape: true })
}

/** A row of clickable previews for the pictures at `paths`, or null when none loads. */
export async function thumbs($: Engine, e: RenderInput, paths: string[]) {
  const { Box, Text, Button, Image } = $.ui.resolve(e as RenderInput<'Pane', 'terminal'>)
  const most = Math.max(8, Math.min(32, (e.viewport?.columns ?? 80) - 4))
  const cards = []
  let bytes = 0
  for (const path of paths) {
    if (cards.length === MAX_SHOWN) break
    const pic = await load($, path, THUMB_SIDE)
    if (!pic || bytes + pic.bytes > TREE_BYTES) continue
    bytes += pic.bytes
    cards.push(
      <Button key={`pic:${path}`} plain label={nameOf(path)} onPress={() => openFull($, path)}>
        <Box flexDirection="column">
          <Image source={{ png: pic.png }} {...fit(pic, { columns: most, rows: 14 })} alt={nameOf(path)} />
          <Text dimColor>{nameOf(path)}</Text>
        </Box>
      </Button>,
    )
  }
  if (cards.length === 0) return null

  return (
    <Box flexDirection="row" flexWrap="wrap" columnGap={2}>
      {cards}
    </Box>
  )
}

/** The full-window view of the picture last clicked. */
export async function fullView($: Engine, e: RenderInput<'Pane', 'terminal'>) {
  const { Box, Text, Image } = $.ui.resolve(e)
  const path = await read($, viewing)
  const pic = path ? await load($, path, FULL_SIDE) : null
  if (!path || !pic) return <Text dimColor>No picture to show. Esc closes this.</Text>
  const room = fit(pic, { columns: e.props.bodyColumns, rows: Math.max(4, (e.viewport?.rows ?? 30) - 3) })

  return (
    <Box flexDirection="column" alignItems="center">
      <Image key="full" source={{ png: pic.png }} {...room} alt={path} />
      <Text dimColor>{path} · Esc closes</Text>
    </Box>
  )
}
