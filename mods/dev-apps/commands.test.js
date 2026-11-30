import { test } from "node:test";
import { expect } from "../../test-support/expect.js";

import { copyEnvFiles, lastError, named, startCommands, stopCommand } from './commands.js'

const script = (argv) => argv?.[argv.indexOf('-c') + 1] ?? ''
const OUTSIDE_HERDR = ['systemd-run', '--user', '--quiet', '--collect', '--same-dir', '-E', 'PATH', 'sh', '-c']

for (const [what, argv] of [
  ['a docker start', startCommands('shop', { kind: 'docker', watch: true })[0]],
  ['a docker stop', stopCommand('shop', { kind: 'docker', watch: true })],
  ['an npm start', startCommands('shop', { kind: 'npm', scripts: ['dev'], manager: 'npm' })[0]],
]) {
  test(`${what} runs as a user service, so it outlives Herdr's call`, () => {
    expect(argv.slice(0, OUTSIDE_HERDR.length)).toEqual(OUTSIDE_HERDR)
  })
}

test('a docker project with develop.watch stops the watch already in its folder, then starts compose watch', () => {
  const started = script(startCommands('shop', { kind: 'docker', watch: true })[0])
  const [kill, watch] = [started.indexOf('kill -TERM'), started.indexOf('exec docker compose watch')]
  expect([started.includes('readlink /proc/$p/cwd'), kill >= 0 && kill < watch, started.endsWith('exec docker compose watch')]).toEqual([true, true, true])
})

test('a docker watch start empties its log only after the old watch is gone', () => {
  const started = script(startCommands('shop', { kind: 'docker', watch: true })[0])
  expect(started.indexOf('kill -TERM') < started.indexOf('> "$HOME/.cache/dev-apps/$1"/docker.log')).toBe(true)
})

test('stopping a docker project kills the watch before compose down', () => {
  const stopped = script(stopCommand('shop', { kind: 'docker', watch: true }))
  const [kill, down] = [stopped.indexOf('kill -TERM'), stopped.indexOf('docker compose down')]
  expect([stopped.includes('watch.pid'), kill >= 0 && kill < down]).toEqual([false, true])
})

test('a docker project reads its error line from docker.log', () => {
  expect(lastError('shop', { kind: 'docker', watch: true }).slice(4)).toEqual(['shop', 'docker.log'])
})

test('a node project reads its error line from each script log', () => {
  expect(lastError('shop', { kind: 'node', manager: 'npm', scripts: ['dev', 'admin'] }).slice(4)).toEqual(['shop', 'dev.log', 'admin.log'])
})

test('a named compose command aims at that stack', () => {
  expect([named(['docker', 'compose', 'ps'], 'shop'), named(['docker', 'compose', 'ps'], undefined)])
    .toEqual([['docker', 'compose', '-p', 'shop', 'ps'], ['docker', 'compose', 'ps']])
})

test('a docker start passes the stack name as an argument, never inside the script', () => {
  const argv = startCommands('shop', { kind: 'docker', watch: true }, 'shadowboard')[0]
  expect([argv.slice(-3), script(argv).includes('shadowboard')]).toEqual([['sh', 'shop', 'shadowboard'], false])
})

test('a docker watch start also stops watches in other checkouts of the same repo', () => {
  expect(script(startCommands('shop', { kind: 'docker', watch: true })[0]).includes('--git-common-dir')).toBe(true)
})

test('copying env files passes the main checkout as an argument', () => {
  expect(copyEnvFiles('/home/me/shop').slice(-2)).toEqual(['sh', '/home/me/shop'])
})

test('a docker start without watch rebuilds, so a worktree runs its own code', () => {
  expect(script(startCommands('shop', { kind: 'docker', watch: false })[0]).endsWith('exec docker compose up -d --build')).toBe(true)
})

test('a docker stop skips a watch whose folder cannot be read', async () => {
  const { execFileSync } = await import('node:child_process')
  const { chmodSync, existsSync, mkdirSync, mkdtempSync, writeFileSync } = await import('node:fs')
  const dir = mkdtempSync('/tmp/dev-apps-test-'), bin = `${dir}/bin`
  mkdirSync(bin)
  for (const [name, body] of [['pgrep', 'echo 999999999'], ['kill', `touch ${dir}/killed`], ['docker', 'true'], ['timeout', 'true']]) {
    writeFileSync(`${bin}/${name}`, `#!/bin/sh\n${body}\n`)
    chmodSync(`${bin}/${name}`, 0o755)
  }
  const argv = stopCommand('shop', { kind: 'docker', watch: true })
  const env = { ...process.env, HOME: dir, PATH: `${bin}:${process.env.PATH}` }

  execFileSync('sh', ['-c', script(argv).replaceAll('kill -TERM', `${bin}/kill`), 'sh', 'shop', ''], { cwd: new URL('.', import.meta.url).pathname, env })

  expect(existsSync(`${dir}/killed`)).toBe(false)
})

test('a docker stop kills a watch of its stack whose worktree was deleted', async () => {
  const { execFileSync, spawn } = await import('node:child_process')
  const { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } = await import('node:fs')
  const dir = mkdtempSync('/tmp/dev-apps-test-'), bin = `${dir}/bin`, gone = `${dir}/gone`
  mkdirSync(bin)
  mkdirSync(gone)
  const old = spawn('sleep', ['30'], { cwd: gone, env: { ...process.env, COMPOSE_PROJECT_NAME: 'shop-stack' } })
  rmSync(gone, { recursive: true })
  for (const [name, body] of [['pgrep', `echo ${old.pid}`], ['kill', `touch ${dir}/killed`], ['docker', 'true'], ['timeout', 'true']]) {
    writeFileSync(`${bin}/${name}`, `#!/bin/sh\n${body}\n`)
    chmodSync(`${bin}/${name}`, 0o755)
  }
  const argv = stopCommand('shop', { kind: 'docker', watch: true }, 'shop-stack')
  const env = { ...process.env, HOME: dir, PATH: `${bin}:${process.env.PATH}` }

  execFileSync('sh', ['-c', script(argv).replaceAll('kill -TERM', `${bin}/kill`), 'sh', 'shop', 'shop-stack'], { cwd: new URL('.', import.meta.url).pathname, env })
  old.kill()

  expect(existsSync(`${dir}/killed`)).toBe(true)
})
