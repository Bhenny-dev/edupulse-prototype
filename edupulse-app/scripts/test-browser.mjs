import { mkdtemp, rm } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'

const configuredDataDir = process.env.PW_DATA_DIR
const dataDir = configuredDataDir || await mkdtemp(join(tmpdir(), 'edupulse-browser-'))
const ownedDataDir = !configuredDataDir
const cli = resolve('node_modules/@playwright/test/cli.js')
const child = spawn(process.execPath, [cli, 'test', ...process.argv.slice(2)], {
  env: { ...process.env, PW_DATA_DIR: dataDir },
  stdio: 'inherit',
})

for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal))

const result = await new Promise(resolveResult => {
  child.once('error', error => resolveResult({ code: 1, error }))
  child.once('exit', (code, signal) => resolveResult({ code: code ?? (signal ? 1 : 0), signal }))
})

if (ownedDataDir) await rm(dataDir, { recursive: true, force: true })
if (result.error) throw result.error
process.exitCode = result.code
