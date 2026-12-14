import { expect, test } from 'claude-code/testing'
import type { EngineInterface } from 'claude-code'

import { load } from './pictures'

const PNG = 'iVBORw0KGgo='

function fakeEngine(answers: number[]) {
  const runs: string[] = []
  const engine = {
    fs: { stat: async () => ({ kind: 'file', size: 1, mtimeMs: 1 }) },
    process: {
      run: async (argv: readonly string[]) => {
        runs.push(argv[4]!)
        const exitCode = answers.shift() ?? 0

        return { exitCode, stdout: `10 20\n${PNG}`, stderr: '' }
      },
    },
  }

  return { $: engine as unknown as EngineInterface, runs }
}

test('load tries a home picture again after it was missing the first time', async () => {
  const { $, runs } = fakeEngine([3, 0])
  const first = await load($, '~/shots/later.png', 480)
  const second = await load($, '~/shots/later.png', 480)
  expect([first, second?.width, runs.length]).toEqual([null, 10, 2])
})
