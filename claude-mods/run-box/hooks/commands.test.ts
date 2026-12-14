import { expect, test } from 'claude-code/testing'

import { findCommands } from './commands'

test('findCommands returns each line that starts with "! ", without the prefix', () => {
  const text = 'Log in first:\n\n! aws sso login --profile dev\n\nThen:\n! npm run deploy  \n'
  expect(findCommands(text)).toEqual(['aws sso login --profile dev', 'npm run deploy'])
})

test('findCommands skips "! " lines inside a code fence', () => {
  const text = '```sh\n! aws sso login\n```\n! gh auth login'
  expect(findCommands(text)).toEqual(['gh auth login'])
})

test('findCommands skips a "!" that is not at the start or has no space after it', () => {
  const text = 'Type `! ls` to run it.\n!ls\n  ! indented\n! '
  expect(findCommands(text)).toEqual([])
})
