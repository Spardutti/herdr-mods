import { expect, test } from 'claude-code/testing'

import { callPaths, picturePaths } from './paths'

test('picturePaths finds absolute, relative and home paths once each, in order', async () => {
  const text = 'Saved /tmp/a.png and out/b.JPG, see ~/c.webp. Again /tmp/a.png'
  expect(picturePaths(text)).toEqual(['/tmp/a.png', 'out/b.JPG', '~/c.webp'])
})

test('picturePaths skips web links, Windows paths and other files', async () => {
  const text = 'https://x.dev/a.png C:\\pics\\b.png notes.md shot.pngx'
  expect(picturePaths(text)).toEqual([])
})

test('picturePaths strips markdown around a path', async () => {
  expect(picturePaths('Look at **`art/hero.gif`**.')).toEqual(['art/hero.gif'])
})

test('callPaths reads a Bash command and its output split over lines', async () => {
  const paths = callPaths({ command: 'ls shots' }, { stdout: 'one.png\ntwo.jpeg\n' })
  expect(paths).toEqual(['one.png', 'two.jpeg'])
})
