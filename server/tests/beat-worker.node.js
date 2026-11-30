// tests for the beat worker, run with npm run test:server
// supabase and the python music worker are faked so nothing real is touched

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGenerationWorker } from '../generation.js'
import { generationPrompt, wavDurationMs } from '../generation-utils.js'

// a tiny real wav file, 8000 bytes a second so the length in ms is easy to check
function makeWav(dataBytes) {
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + dataBytes, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16)     // fmt chunk size
  header.writeUInt16LE(1, 20)      // pcm
  header.writeUInt16LE(1, 22)      // mono
  header.writeUInt32LE(8000, 24)   // sample rate
  header.writeUInt32LE(8000, 28)   // bytes per second
  header.writeUInt16LE(1, 32)      // block align
  header.writeUInt16LE(8, 34)      // bits per sample
  header.write('data', 36)
  header.writeUInt32LE(dataBytes, 40)
  return Buffer.concat([header, Buffer.alloc(dataBytes)])
}

// pretend supabase, answers from the rows given and remembers what the worker did
function fakeAdmin({ job, beat, sounds = {} }) {
  const calls = { rpc: [], updates: [], uploads: [], signed: [] }

  // every from(...) chain ends up here when awaited
  function answer(query) {
    if (query.op === 'update') {
      calls.updates.push({ table: query.table, changes: query.changes })
      return { error: null }
    }
    if (query.table === 'beats') return { data: beat, error: null }
    if (query.table === 'sounds') return { data: sounds[query.filters.id] ?? null, error: null }
    return { data: null, error: null }
  }

  return {
    calls,
    async rpc(name, args) {
      calls.rpc.push({ name, args })
      if (name === 'claim_beat_generation') return { data: job, error: null }
      return { data: true, error: null }  // finish_beat_generation
    },
    from(table) {
      const query = { table, op: 'select', filters: {} }
      const chain = {
        select: () => chain,
        update: (changes) => { query.op = 'update'; query.changes = changes; return chain },
        eq: (column, value) => { query.filters[column] = value; return chain },
        maybeSingle: () => chain,
        then: (resolve, reject) => Promise.resolve(answer(query)).then(resolve, reject),
      }
      return chain
    },
    storage: {
      from: (bucket) => ({
        createSignedUrl: async (path) => {
          calls.signed.push({ bucket, path })
          return { data: { signedUrl: `https://signed.test/${bucket}/${path}` }, error: null }
        },
        upload: async (path, bytes) => { calls.uploads.push({ bucket, path, bytes }); return { error: null } },
        remove: async () => ({ error: null }),
      }),
    },
  }
}

// pretend python music worker, status is what GET /music/jobs/:id says
function fakeMusicWorker(status, wav = makeWav(8000)) {
  const requests = []
  async function request(path, { method = 'GET', body } = {}) {
    requests.push({ method, path, body })
    if (method === 'POST') return { json: async () => ({ id: body.job_id }) }
    if (path.endsWith('/artifacts/rendered')) return { arrayBuffer: async () => wav }
    return { json: async () => ({ status, result: { artifacts: { rendered: 'rendered.wav' } } }) }
  }
  return { request, requests }
}

const BEAT_ID = '11111111-1111-1111-1111-111111111111'
const OWNER = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const job = () => ({ beat_id: BEAT_ID, worker_job_id: null, lease_token: 'lease-1', prompt: null, duration: 10 })
const beat = {
  id: BEAT_ID, user_id: OWNER, speed: 120, genre: 'house',
  sounds_beats: [{ sound_id: 'sound-1', category: 'percussion' }],
}
const ownPrivateSound = { id: 'sound-1', user_id: OWNER, visibility: 'private', storage_path: `${OWNER}/a.wav`, classification: null }

test('generationPrompt puts the genre and tempo in the prompt', () => {
  const prompt = generationPrompt({ genre: 'lofi', speed: 90 })
  assert.match(prompt, /lofi/)
  assert.match(prompt, /90 BPM/)
})

test('generationPrompt has a default style when there is no genre', () => {
  assert.match(generationPrompt({ speed: 100 }), /balanced groove/)
})

test('wavDurationMs reads the length of a wav', () => {
  assert.equal(wavDurationMs(makeWav(8000)), 1000)
  assert.equal(wavDurationMs(makeWav(4000)), 500)
})

test('wavDurationMs rejects files that are not wavs', () => {
  assert.throws(() => wavDurationMs(Buffer.from('not a wav file at all')), /invalid WAV/)
})

test('worker does nothing when the queue is empty', async () => {
  const admin = fakeAdmin({ job: null, beat })
  const music = fakeMusicWorker('completed')
  const { processNextBeat } = createGenerationWorker({ admin, request: music.request })
  assert.equal(await processNextBeat(), false)
  assert.equal(music.requests.length, 0)
})

test('worker sends the job, then saves the finished wav and marks the beat completed', async () => {
  const admin = fakeAdmin({ job: job(), beat, sounds: { 'sound-1': ownPrivateSound } })
  const music = fakeMusicWorker('completed')
  const { processNextBeat } = createGenerationWorker({ admin, request: music.request })

  assert.equal(await processNextBeat(), true)

  // the sound went to the music worker as a signed link from the private bucket
  const submitted = music.requests.find((r) => r.method === 'POST')
  assert.equal(submitted.body.job_id, BEAT_ID)
  assert.equal(submitted.body.sample_sources[0].classification, 'percussion')
  assert.equal(admin.calls.signed[0].bucket, 'sounds-private')

  // the wav was stored as <beat id>.wav in the beats bucket
  assert.equal(admin.calls.uploads.length, 1)
  assert.equal(admin.calls.uploads[0].bucket, 'beats')
  assert.equal(admin.calls.uploads[0].path, `${BEAT_ID}.wav`)

  const finish = admin.calls.rpc.find((call) => call.name === 'finish_beat_generation')
  assert.equal(finish.args.p_status, 'completed')
  assert.equal(finish.args.p_duration, 1000)
})

test('worker waits without uploading while the music worker is still running', async () => {
  const admin = fakeAdmin({ job: job(), beat, sounds: { 'sound-1': ownPrivateSound } })
  const music = fakeMusicWorker('running')
  const { processNextBeat } = createGenerationWorker({ admin, request: music.request })

  assert.equal(await processNextBeat(), false)
  assert.equal(admin.calls.uploads.length, 0)
  // the worker job id is saved so the next try checks on it instead of sending it again
  assert.ok(admin.calls.updates.some((u) => u.table === 'beat_worker_jobs' && u.changes.worker_job_id === BEAT_ID))
  assert.equal(admin.calls.rpc.some((call) => call.name === 'finish_beat_generation'), false)
})

test('worker fails the beat when a sound became private to someone else', async () => {
  const someoneElses = { ...ownPrivateSound, user_id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb' }
  const admin = fakeAdmin({ job: job(), beat, sounds: { 'sound-1': someoneElses } })
  const music = fakeMusicWorker('completed')
  const { processNextBeat } = createGenerationWorker({ admin, request: music.request })

  await processNextBeat()

  assert.equal(music.requests.length, 0)  // never sent to the music worker
  const finish = admin.calls.rpc.find((call) => call.name === 'finish_beat_generation')
  assert.equal(finish.args.p_status, 'failed')
})

test('worker fails the beat when the music worker fails', async () => {
  const admin = fakeAdmin({ job: job(), beat, sounds: { 'sound-1': ownPrivateSound } })
  const music = fakeMusicWorker('failed')
  const { processNextBeat } = createGenerationWorker({ admin, request: music.request })

  await processNextBeat()

  assert.equal(admin.calls.uploads.length, 0)
  const finish = admin.calls.rpc.find((call) => call.name === 'finish_beat_generation')
  assert.equal(finish.args.p_status, 'failed')
})

test('dev fake generation finishes a beat with the placeholder wav', async () => {
  const { fakeMusicRequest } = await import('../dev-fake.js')
  const admin = fakeAdmin({ job: job(), beat, sounds: { 'sound-1': ownPrivateSound } })
  const { processNextBeat } = createGenerationWorker({ admin, request: fakeMusicRequest })

  assert.equal(await processNextBeat(), true)
  assert.equal(admin.calls.uploads.length, 1)
  const finish = admin.calls.rpc.find((call) => call.name === 'finish_beat_generation')
  assert.equal(finish.args.p_status, 'completed')
  assert.ok(finish.args.p_duration > 0)
})
