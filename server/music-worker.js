import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'

if (!process.env.MUSIC_API_KEY) {
  throw new Error('Set MUSIC_API_KEY in .env.local before starting the music worker')
}

const python = process.env.MUSIC_PYTHON || process.env.PYTHON || 'python'

if ((python.includes('/') || python.includes('\\')) && !existsSync(python)) {
  throw new Error(`MUSIC_PYTHON does not exist: ${python}`)
}

const preflight = spawnSync(python, ['-c', 'import uvicorn'], { encoding: 'utf8' })
if (preflight.error?.code === 'ENOENT') {
  throw new Error(`Python was not found: ${python}. Set MUSIC_PYTHON in .env.local to the music environment's Python executable.`)
}
if (preflight.status !== 0) {
  throw new Error(
    `The configured music Python does not include uvicorn: ${python}\n` +
    `Install the worker environment with: ${python} -m pip install -r Pattern_Testing/requirements.txt`,
  )
}

const worker = spawn(
  python,
  ['-m', 'uvicorn', 'api:app', '--host', '127.0.0.1', '--port', '8000', '--workers', '1'],
  { cwd: new URL('../Pattern_Testing/', import.meta.url), env: process.env, stdio: 'inherit' },
)

worker.on('error', (error) => {
  console.error(`Could not start the music worker with ${python}:`, error.message)
  process.exitCode = 1
})

worker.on('exit', (code, signal) => {
  if (signal) console.error(`Music worker stopped by ${signal}`)
  process.exitCode = code ?? 1
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => worker.kill(signal))
}
