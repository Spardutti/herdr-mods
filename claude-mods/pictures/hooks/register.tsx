import { atom, read, update } from 'claude-code'
import type { EngineInterface, On, Register, RenderElement, RenderInput } from 'claude-code'

import { fullView, thumbs } from './cards'
import { callPaths, picturePaths } from './paths'
import { withTables } from './table'
import { savePasted } from './pictures'
import type { PastedPictures } from '../types'

const pasted = atom({ plugin: 'pictures', key: 'pasted' } as const, {} as PastedPictures)
const DIFF_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])

async function withThumbs(
  $: EngineInterface,
  e: RenderInput,
  { drawn, paths }: { drawn: RenderElement; paths: string[] },
) {
  if (e.surface !== 'terminal' || paths.length === 0) return drawn
  const row = await thumbs($, e, paths)
  if (!row) return drawn
  const { Box } = $.ui.resolve(e as RenderInput<'Pane', 'terminal'>)

  return (
    <Box flexDirection="column">
      {drawn}
      {row}
    </Box>
  )
}

type Block = { type: string; source?: { type?: string; data?: string; media_type?: string } }

async function rememberPasted($: EngineInterface, row: string, content: readonly unknown[]) {
  const images = (content as Block[]).filter(b => b.type === 'image' && b.source?.type === 'base64' && b.source.data)
  const saved = await Promise.all(images.map(b => savePasted($, b.source!.data!, b.source!.media_type ?? 'image/png')))
  const files = saved.filter((f): f is string => !!f)
  if (files.length > 0) await update($, pasted, all => ({ ...all, [row]: files }))
}

// The screen names a user row by its uuid with the last 12 digits zeroed; the first 24 characters match.
const sameRow = (uuid: string, requestId: string) => uuid.slice(0, 24) === requestId.slice(0, 24)

function rememberPastes(on: On) {
  on('session.append', { door: 'prompt' }, async ($, e, next) => {
    await rememberPasted($, e.uuid, e.message.content).catch(() => undefined)

    return next(e)
  }).catch(($, e, next) => next(e))
}

function hideDiffs(on: On) {
  on('ui.render', { component: 'ToolResult' }, ($, e, next) => {
    const isDiff = DIFF_TOOLS.has(e.props.tool) && !e.props.isExpanded && !e.props.isErrored
    if (!isDiff) return next(e)
    const { Box } = $.ui.resolve(e)

    return <Box />
  })
}

function toolPictures(on: On) {
  on('ui.render', { component: 'ToolUse' }, async ($, e, next) =>
    withThumbs($, e, { drawn: await next(e), paths: e.props.isRunning ? [] : callPaths(e.props.input, e.props.output) }),
  )

  on('ui.render', { component: 'ToolGroup' }, async ($, e, next) => {
    const isQuiet = e.props.isActive || e.props.isExpanded
    const paths = isQuiet ? [] : e.props.calls.flatMap(c => callPaths(c.input, c.output))

    return withThumbs($, e, { drawn: await next(e), paths: [...new Set(paths)] })
  })
}

function messagePictures(on: On) {
  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    const drawn = ((await withTables($, e, next)) ?? (await next(e))) as RenderElement

    return withThumbs($, e, { drawn, paths: picturePaths(e.props.text) })
  })

  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    const all = await read($, pasted)
    const saved = Object.entries(all).find(([uuid]) => sameRow(uuid, e.requestId))?.[1] ?? []

    return withThumbs($, e, { drawn: await next(e), paths: [...saved, ...picturePaths(e.props.text)] })
  })
}

export const register: Register = on => {
  rememberPastes(on)
  hideDiffs(on)
  toolPictures(on)
  messagePictures(on)
  on('ui.render', { component: 'Pane', requestId: 'picture' }, ($, e, next) =>
    e.surface === 'terminal' ? fullView($, e) : next(e),
  )
}
