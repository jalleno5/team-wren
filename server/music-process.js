import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const projectRoot = fileURLToPath(new URL('../', import.meta.url))
const musicRoot = fileURLToPath(new URL('../Pattern_Testing/', import.meta.url))

export function usesLocalMusicWorker(value) {
  try {
    const url = new URL(value)
    return ['127.0.0.1', 'localhost', '::1'].includes(url.hostname) && url.port === '8000'
  } catch {
    return false
  }
}

function configuredPython() {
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
      `Install the worker environment with: ${python} -m pip install -r ${projectRoot}Pattern_Testing/requirements.txt`,
    )
  }
  return python
}

export async function localMusicWorkerIsRunning() {
  if (!usesLocalMusicWorker(process.env.MUSIC_WORKER_URL) || !process.env.MUSIC_API_KEY) return false
  try {
    const response = await fetch(`${process.env.MUSIC_WORKER_URL.replace(/\/$/, '')}/openapi.json`, {
      headers: { Authorization: `Bearer ${process.env.MUSIC_API_KEY}` },
      signal: AbortSignal.timeout(1500),
    })
    if (!response.ok) return false
    const schema = await response.json()
    return schema?.info?.title === 'Everyday sound music worker'
  } catch {
    return false
  }
}

export function startMusicWorker({ exitWithWorker = false } = {}) {
  if (!process.env.MUSIC_API_KEY) throw new Error('Set MUSIC_API_KEY in .env.local before starting the API')
  const python = configuredPython()
  const worker = spawn(
    python,
    ['-m', 'uvicorn', 'api:app', '--host', '127.0.0.1', '--port', '8000', '--workers', '1'],
    { cwd: musicRoot, env: process.env, stdio: 'inherit' },
  )

  worker.on('error', (error) => {
    console.error(`Could not start the music generator with ${python}:`, error.message)
    if (exitWithWorker) process.exitCode = 1
  })

  worker.on('exit', (code, signal) => {
    if (signal) console.error(`Music generator stopped by ${signal}`)
    else if (code) console.error(`Music generator exited with code ${code}`)
    if (exitWithWorker) process.exitCode = code ?? 1
  })

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => worker.kill('SIGTERM'))
  }
  return worker
}

export async function ensureLocalMusicWorker() {
  if (await localMusicWorkerIsRunning()) {
    console.log('Using the music generator already running behind POST /api/beats')
    return null
  }
  console.log('Starting local music generator behind POST /api/beats')
  return startMusicWorker()
}
