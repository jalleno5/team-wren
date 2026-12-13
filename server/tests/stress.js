// pretends to be lots of people using the app at once
// makes temporary accounts and deletes them at the end
// node --env-file=.env.local server/tests/stress.js --users 5
// add --beats to also generate a real beat for every user (slow)

import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { parseArgs } from 'node:util'
import { createClient } from '@supabase/supabase-js'

const { values: options } = parseArgs({
  options: {
    users: { type: 'string', default: '5' },
    beats: { type: 'boolean', default: false },
    api: { type: 'string', default: 'http://localhost:3001' },
  },
})
const USERS = Number(options.users)
if (!Number.isInteger(USERS) || USERS < 1 || USERS > 30) throw new Error('--users must be 1 to 30')

const BEAT_TIMEOUT_MS = 30 * 60 * 1000  // the frontend also gives up after 30 minutes
const { VITE_SUPABASE_URL: URL_, VITE_SUPABASE_ANON_KEY: ANON, SUPABASE_SECRET_KEY: SECRET } = process.env
const noSession = { auth: { persistSession: false, autoRefreshToken: false } }
const admin = createClient(URL_, SECRET, noSession)
const wav = await readFile(new URL('../../Pattern_Testing/Sounds/hand_clap.wav', import.meta.url))

const results = {}  // step name -> { times, errors }
let stopping = false

// ctrl+c stops the users early but still cleans up
process.once('SIGINT', () => { stopping = true; console.log('\nstopping, cleaning up...') })

// times one step and remembers if it failed
async function timed(name, run) {
  if (stopping) throw new Error('stopped')
  const result = (results[name] ??= { times: [], errors: [] })
  const start = performance.now()
  try {
    return await run()
  } catch (error) {
    result.errors.push(error.message)
    throw error
  } finally {
    result.times.push(performance.now() - start)
  }
}

async function send(url, init) {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(90_000) })
  const text = await response.text()
  if (!response.ok) throw new Error(`${response.status} ${text.slice(0, 120)}`)
  return text ? JSON.parse(text) : null
}

// calls our api as one user
const api = (person, method, path, body) => send(options.api + path, {
  method,
  headers: { Authorization: `Bearer ${person.token}`, 'Content-Type': 'application/json' },
  body: body && JSON.stringify(body),
})

async function makePerson(people) {
  const email = `loadtest-${randomUUID()}@example.com`
  const password = randomUUID()
  const made = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (made.error) throw made.error
  const person = { id: made.data.user.id }
  people.push(person)  // saved before signing in so it always gets cleaned up

  const login = await createClient(URL_, ANON, noSession).auth.signInWithPassword({ email, password })
  if (login.error) throw login.error
  person.token = login.data.session.access_token
}

// what one person does in the app
async function useApp(person) {
  await sleep(Math.random() * 2000)  // people don't all click at the same instant
  await timed('profile', () => api(person, 'GET', '/api/profile'))
  await timed('browse sounds', () => api(person, 'GET', '/api/sounds?scope=public'))

  const upload = await timed('get upload link', () => api(person, 'POST', '/api/uploads', {
    purpose: 'sound', content_type: 'audio/wav', size_bytes: wav.length,
  }))
  await timed('upload file', () => send(upload.upload_url, { method: 'PUT', headers: upload.headers, body: wav }))
  const sound = await timed('save sound', () => api(person, 'POST', '/api/sounds', {
    title: 'load test', storage_path: upload.storage_path, duration_in_ms: 1000,
  }))
  await timed('playback link', () => api(person, 'GET', `/api/sounds/${sound.id}/playback`))
  const { category } = await timed('classify', () => api(person, 'POST', '/api/classify', { sound_id: sound.id }))

  if (!options.beats) return
  const beat = await timed('queue beat', () => api(person, 'POST', '/api/beats', {
    title: 'load test', speed: 120, genre: 'house', duration: 5, sounds: [{ sound_id: sound.id, category }],
  }))

  // check every second like the frontend does
  await timed('beat finished', async () => {
    const giveUp = Date.now() + BEAT_TIMEOUT_MS
    while (Date.now() < giveUp) {
      // a failed check is counted but doesn't end the wait
      const state = await timed('check beat', () => api(person, 'GET', `/api/beats/${beat.id}`))
        .catch((error) => { if (stopping) throw error })
      if (state?.status === 'completed') return
      if (state?.status === 'failed') throw new Error(`beat failed: ${state.error}`)
      await sleep(1000)
    }
    throw new Error('beat took over 30 minutes')
  })
  await timed('download link', () => api(person, 'GET', `/api/beats/${beat.id}/download`))
}

// deletes everything through the api so the files go too, then the account
async function cleanUp(person) {
  try {
    if (person.token) {
      for (const beat of await api(person, 'GET', '/api/beats')) await api(person, 'DELETE', `/api/beats/${beat.id}`)
      for (const sound of await api(person, 'GET', '/api/sounds')) await api(person, 'DELETE', `/api/sounds/${sound.id}`)
    }
  } catch (error) {
    // keep the account so the leftovers can still be found
    return console.error(`could not clean up account ${person.id}:`, error.message)
  }
  const { error } = await admin.auth.admin.deleteUser(person.id)
  if (error) console.error(`could not delete account ${person.id}:`, error.message)
}

function report() {
  const seconds = (ms) => (ms / 1000).toFixed(2)
  console.table(Object.fromEntries(Object.entries(results).map(([name, { times, errors }]) => {
    const sorted = times.toSorted((a, b) => a - b)
    const p95 = sorted[Math.ceil(sorted.length * 0.95) - 1]
    const median = sorted[Math.ceil(sorted.length * 0.5) - 1]
    return [name, { count: times.length, failed: errors.length, 'median s': seconds(median), 'p95 s': seconds(p95), 'max s': seconds(sorted.at(-1)) }]
  })))
  for (const [name, { errors }] of Object.entries(results)) {
    for (const message of new Set(errors)) {
      console.log(`${name}: ${message} (x${errors.filter((e) => e === message).length})`)
    }
  }
}

const people = []
try {
  await send(`${options.api}/api/health`)  // stop now if the api isn't running
  console.log(`making ${USERS} accounts...`)
  for (let i = 0; i < USERS && !stopping; i++) await makePerson(people)  // one at a time, supabase limits logins

  console.log('starting')
  const ended = await Promise.allSettled(people.map(useApp))
  const ok = ended.filter((e) => e.status === 'fulfilled').length
  console.log(`${ok} of ${USERS} users finished everything`)
  report()
  if (ok < USERS) process.exitCode = 1
} finally {
  for (const person of people) await cleanUp(person)
}