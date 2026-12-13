import { existsSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const projectRoot = fileURLToPath(new URL('../', import.meta.url))
const venvPython = fileURLToPath(new URL('../classify/.venv/bin/python', import.meta.url))

export function usesLocalClassifier(value) {
  try {
    const url = new URL(value)
    return ['127.0.0.1', 'localhost', '::1'].includes(url.hostname) && url.port === '8001'
  } catch {
    return false
  }
}

export function startClassifier({ exitWithWorker = false } = {}) {
  const python = process.env.CLASSIFY_PYTHON || (existsSync(venvPython) ? venvPython : 'python')
  const worker = spawn(
    python,
    ['-m', 'uvicorn', 'classify_server:app', '--host', '127.0.0.1', '--port', '8001', '--workers', '1'],
    { cwd: `${projectRoot}classify`, env: process.env, stdio: 'inherit' },
  )

  worker.on('error', (error) => {
    console.error(`Could not start the classifier with ${python}:`, error.message)
    if (exitWithWorker) process.exitCode = 1
  })

  worker.on('exit', (code, signal) => {
    if (signal) console.error(`Classifier stopped by ${signal}`)
    else if (code) console.error(`Classifier exited with code ${code}`)
    if (exitWithWorker) process.exitCode = code ?? 1
  })

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => worker.kill('SIGTERM'))
  }
  return worker
}
