import type { EngineInterface, Register, RenderElement, RenderInput } from 'claude-code'

import { findCommands } from './commands'
import { copyCommand, copyLabel } from './copier'
import { readRuns, runCommand } from './runner'
import type { RunState } from '../types'

type Input = RenderInput<'AssistantMessage'>

function status($: EngineInterface, e: Input, run: RunState | undefined) {
  const { Text } = $.ui.resolve(e)
  if (!run) return null
  if (run.isRunning) return <Text color="text-warning">running…</Text>
  const isOk = run.exitCode === 0

  return <Text color={isOk ? 'text-success' : 'text-danger'}>{isOk ? '✓ done' : `✗ exit ${run.exitCode}`}</Text>
}

async function runBox($: EngineInterface, e: Input, { id, command, run }: { id: string; command: string; run?: RunState }) {
  const { Box, Text, Button } = $.ui.resolve(e)
  const copied = await copyLabel($, id)

  return (
    <Box key={id} flexDirection="column" alignSelf="flex-start" borderStyle="round" borderColor="border" paddingX={1}>
      <Box columnGap={2}>
        <Text>
          <Text color="text-muted">$ </Text>
          <Text bold color="text-accent">{command}</Text>
        </Text>
        <Box flexDirection="column">
          {!run?.isRunning && <Button key={id} label="▶ Run" onPress={() => runCommand($, id, command)} />}
          <Button key={`${id}:copy`} label={copied} onPress={() => copyCommand($, id, command)} />
        </Box>
        {status($, e, run)}
      </Box>
      {run?.tail ? <Text color="text-secondary">{run.tail}</Text> : null}
    </Box>
  )
}

export const register: Register = on => {
  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    const drawn = (await next(e)) as RenderElement
    const commands = e.surface === 'terminal' ? findCommands(e.props.text ?? '') : []
    if (commands.length === 0) return drawn
    const { Box } = $.ui.resolve(e)
    const all = await readRuns($)
    const boxes = await Promise.all(
      commands.map((command, i) => {
        const id = `${e.requestId}:${i}`

        return runBox($, e, { id, command, run: all[id] })
      }),
    )

    return (
      <Box flexDirection="column">
        {drawn}
        {boxes}
      </Box>
    )
  })
}
