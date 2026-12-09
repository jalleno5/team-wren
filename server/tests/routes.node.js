// tests for the api endpoints' rules, run with npm run test:server
// supabase is faked so nothing real is touched

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HttpError } from '../http.js'

// supabase.js refuses to load without these, so use dummy values
// the address goes nowhere, so if a test ever reached the real admin client it would fail instead of touching our project
process.env.VITE_SUPABASE_URL = 'http://127.0.0.1:9'
process.env.VITE_SUPABASE_ANON_KEY = 'test-anon-key'
process.env.SUPABASE_SECRET_KEY = 'test-secret-key'
delete process.env.MUSIC_WORKER_URL
delete process.env.MUSIC_API_KEY
delete process.env.CLASSIFY_WORKER_URL

// imported after the env is set, a normal import would run first
const { findRoute } = await import('../routes.js')

const me = { id: 'user-1', email: 'me@test.com' }

// pretend supabase client (the "db" each route gets)
// answers: what each table sends back, e.g. { sounds: { data: [...], error: null } }
function fakeDb(answers = {}) {
  const queries = []
  const uploads = []

  function from(table) {
    const query = { table, steps: [] }
    queries.push(query)
    const chain = {
      // awaiting the query gives back the answer for its table
      then: (resolve, reject) =>
        Promise.resolve(answers[table] ?? { data: null, error: null }).then(resolve, reject),
    }
    // every query method just remembers it was called and keeps the chain going
    for (const name of ['select', 'insert', 'update', 'delete', 'eq', 'in', 'is', 'gt', 'gte', 'order', 'single', 'maybeSingle']) {
      chain[name] = (...args) => { query.steps.push([name, ...args]); return chain }
    }
    return chain
  }

  const storage = {
    from: (bucket) => ({
      async createSignedUploadUrl(path) {
        uploads.push({ bucket, path })
        return { data: { signedUrl: 'https://upload.test', path }, error: null }
      },
      remove: async () => ({ error: null }),
    }),
  }

  return { from, storage, queries, uploads }
}

// runs an endpoint the way server.js does, without starting a server
function call(method, path, { body = {}, query = {}, db = fakeDb(), user = null, guestToken = null } = {}) {
  const route = findRoute(method, path)
  assert.ok(route, `no route for ${method} ${path}`)
  return route.handler({ params: route.params, query, body, db, user, guestToken, ip: '127.0.0.1' })
}

// a sound row the way supabase returns it
const soundRow = (overrides = {}) => ({
  id: 'sound-1',
  user_id: me.id,
  title: 'Coffee tin kick',
  visibility: 'private',
  storage_path: `${me.id}/abc.webm`,
  classification: null,
  created_at: '2026-12-01T12:00:00.000Z',
  creator: { username: 'luan' },
  ...overrides,
})

// routing

test('findRoute finds a route and fills in the :id', () => {
  const route = findRoute('GET', '/api/sounds/abc/playback')
  assert.ok(route)
  assert.deepEqual(route.params, { id: 'abc' })
})

test('findRoute returns null for unknown paths and wrong methods', () => {
  assert.equal(findRoute('GET', '/api/nope'), null)
  assert.equal(findRoute('PUT', '/api/sounds'), null)
})

test('health check says ok', async () => {
  assert.deepEqual(await call('GET', '/api/health'), { status: 200, body: { status: 'ok' } })
})

// signing in

test('guests get a 401 on everything that needs an account', async () => {
  const needsAccount = [
    ['GET', '/api/profile'],
    ['PATCH', '/api/profile', { username: 'new_name' }],
    ['POST', '/api/uploads'],
    ['GET', '/api/sounds'],
    ['POST', '/api/sounds'],
    ['PATCH', '/api/sounds/sound-1'],
    ['DELETE', '/api/sounds/sound-1'],
    ['POST', '/api/sounds/sound-1/reports'],
    ['GET', '/api/beats'],
    ['PATCH', '/api/beats/beat-1', { title: 'My beat' }],
    ['POST', '/api/beats/beat-1/claim'],
    ['GET', '/api/beats/beat-1/download'],
    ['DELETE', '/api/beats/beat-1'],
  ]
  for (const [method, path, body] of needsAccount) {
    await assert.rejects(call(method, path, { body }), { status: 401 }, `${method} ${path} should need an account`)
  }
})

// supabase errors

test('supabase permission errors become 403 and bad ids become 404', async () => {
  const blocked = fakeDb({ beats: { data: null, error: { code: '42501' } } })
  await assert.rejects(call('GET', '/api/beats', { db: blocked, user: me }), { status: 403 })

  const badId = fakeDb({ beats: { data: null, error: { code: '22P02' } } })
  await assert.rejects(call('GET', '/api/beats', { db: badId, user: me }), { status: 404 })
})

test('unexpected supabase errors are passed on (the server turns them into a 500)', async () => {
  const broken = fakeDb({ beats: { data: null, error: new Error('database is down') } })
  await assert.rejects(call('GET', '/api/beats', { db: broken, user: me }), (error) => !(error instanceof HttpError))
})

// profile

test('profile comes back with the email from the login', async () => {
  const db = fakeDb({ users: { data: { id: me.id, username: 'luan' }, error: null } })
  const { status, body } = await call('GET', '/api/profile', { db, user: me })

  assert.equal(status, 200)
  assert.deepEqual(body, { id: me.id, username: 'luan', email: me.email })
})

test('profile username cannot be blank', async () => {
  await assert.rejects(call('PATCH', '/api/profile', { body: { username: '   ' }, user: me }), { status: 400 })
})

// uploads

test('uploads only accept audio files under 10 MB', async () => {
  const good = { purpose: 'sound', content_type: 'audio/wav', size_bytes: 1000 }
  const bad = [
    { ...good, purpose: 'avatar' },
    { ...good, content_type: 'image/png' },
    { ...good, size_bytes: 0 },
    { ...good, size_bytes: 10 * 1024 * 1024 + 1 },
  ]
  for (const body of bad) {
    await assert.rejects(call('POST', '/api/uploads', { body, user: me }), { status: 400 }, JSON.stringify(body))
  }
})

test('uploads go into the private bucket, inside the user\'s own folder', async () => {
  const db = fakeDb()
  const { status, body } = await call('POST', '/api/uploads', {
    body: { purpose: 'sound', content_type: 'audio/wav', size_bytes: 1000 }, db, user: me,
  })

  assert.equal(status, 201)
  assert.match(body.storage_path, /^user-1\/[0-9a-f-]{36}\.wav$/)
  assert.equal(db.uploads[0].bucket, 'sounds-private')
})

// sounds

test('sounds list rejects an unknown scope', async () => {
  await assert.rejects(call('GET', '/api/sounds', { query: { scope: 'everyone' }, user: me }), { status: 400 })
})

test('guests can browse public sounds, and file paths are never sent', async () => {
  const db = fakeDb({ sounds: { data: [soundRow({ visibility: 'public' })], error: null } })
  const { status, body } = await call('GET', '/api/sounds', { query: { scope: 'public' }, db })

  assert.equal(status, 200)
  assert.deepEqual(db.queries[0].steps.find(([name]) => name === 'eq'), ['eq', 'visibility', 'public'])
  assert.equal(body[0].creator, 'luan')
  assert.equal(body[0].storage_path, undefined)
})

test('saving a sound checks the title, file, source and length', async () => {
  const good = { title: 'Door slam', storage_path: `${me.id}/abc.webm`, source_type: 'recorded', duration_in_ms: 1500 }
  const bad = [
    { ...good, title: '  ' },
    { ...good, storage_path: 'user-2/abc.webm' },  // someone else's upload
    { ...good, source_type: 'stolen' },
    { ...good, duration_in_ms: 0 },
    { ...good, duration_in_ms: 1.5 },
  ]
  for (const body of bad) {
    await assert.rejects(call('POST', '/api/sounds', { body, user: me }), { status: 400 }, JSON.stringify(body))
  }
})

test('saving a sound returns it without the file path', async () => {
  const db = fakeDb({ sounds: { data: soundRow({ title: 'Door slam' }), error: null } })
  const { status, body } = await call('POST', '/api/sounds', {
    body: { title: 'Door slam', storage_path: `${me.id}/abc.webm`, duration_in_ms: 1500 }, db, user: me,
  })

  assert.equal(status, 201)
  assert.equal(body.title, 'Door slam')
  assert.equal(body.storage_path, undefined)
})

test('you can\'t edit or delete someone else\'s sound', async () => {
  const db = fakeDb({ sounds: { data: soundRow({ user_id: 'user-2', visibility: 'public' }), error: null } })

  await assert.rejects(call('PATCH', '/api/sounds/sound-1', { body: { title: 'Mine now' }, db, user: me }), { status: 403 })
  await assert.rejects(call('DELETE', '/api/sounds/sound-1', { db, user: me }), { status: 403 })
})

test('sound visibility must be private or public', async () => {
  const db = fakeDb({ sounds: { data: soundRow(), error: null } })
  await assert.rejects(call('PATCH', '/api/sounds/sound-1', { body: { visibility: 'friends' }, db, user: me }), { status: 400 })
})

test('reports need one of the listed reasons', async () => {
  await assert.rejects(call('POST', '/api/sounds/sound-1/reports', { body: { description: 'I just don\'t like it' }, user: me }), { status: 400 })
})

test('reports save the reason and send it back as description', async () => {
  const db = fakeDb({
    sounds: { data: soundRow({ user_id: 'user-2', visibility: 'public' }), error: null },
    sound_reports: { data: { id: 'report-1', sound_id: 'sound-1', reason: 'Spam or misleading', created_at: 'now' }, error: null },
  })
  const { status, body } = await call('POST', '/api/sounds/sound-1/reports', {
    body: { description: 'Spam or misleading' }, db, user: me,
  })

  assert.equal(status, 201)
  assert.equal(body.description, 'Spam or misleading')
  const insert = db.queries.find((query) => query.table === 'sound_reports').steps[0]
  assert.deepEqual(insert, ['insert', { sound_id: 'sound-1', reporter_id: me.id, reason: 'Spam or misleading' }])
})

// classify

test('classify needs a sound_id', async () => {
  await assert.rejects(call('POST', '/api/classify', { body: {} }), { status: 400 })
})

// beats

const sound = (id, category = 'percussion') => ({ sound_id: id, category })
const goodBeat = { title: 'Test beat', speed: 120, genre: 'jazz', sounds: [sound('a'), sound('b')] }

test('a beat needs 1 to 4 different sounds, each with a category', async () => {
  const bad = [
    { ...goodBeat, sounds: [] },
    { ...goodBeat, sounds: [sound('a'), sound('b'), sound('c'), sound('d'), sound('e')] },
    { ...goodBeat, sounds: [sound('a'), sound('a')] },
    { ...goodBeat, sounds: [sound('a', 'loud')] },
  ]
  for (const body of bad) {
    await assert.rejects(call('POST', '/api/beats', { body, user: me }), { status: 400 }, JSON.stringify(body.sounds))
  }
})

test('a beat needs a speed from 60 to 200 and a length from 1 to 30 seconds', async () => {
  const bad = [
    { ...goodBeat, speed: 59 },
    { ...goodBeat, speed: 201 },
    { ...goodBeat, speed: 120.5 },
    { ...goodBeat, duration: 0 },
    { ...goodBeat, duration: 31 },
    { ...goodBeat, prompt: 'x'.repeat(1601) },
  ]
  for (const body of bad) {
    await assert.rejects(call('POST', '/api/beats', { body, user: me }), { status: 400 }, JSON.stringify(body))
  }
})

test('beats return 503 when music generation isn\'t set up', async () => {
  await assert.rejects(call('POST', '/api/beats', { body: goodBeat, user: me }), { status: 503 })
})

test('renaming a beat needs a title of 100 characters or fewer', async () => {
  await assert.rejects(call('PATCH', '/api/beats/beat-1', { body: { title: ' ' }, user: me }), { status: 400 })
  await assert.rejects(call('PATCH', '/api/beats/beat-1', { body: { title: 'x'.repeat(101) }, user: me }), { status: 400 })
})

test('claiming a guest beat needs the guest token', async () => {
  await assert.rejects(call('POST', '/api/beats/beat-1/claim', { user: me }), { status: 400 })
})

test('you can only download your own finished beats', async () => {
  const notMine = fakeDb({ beats: { data: null, error: null } })
  await assert.rejects(call('GET', '/api/beats/beat-1/download', { db: notMine, user: me }), { status: 403 })

  const unfinished = fakeDb({ beats: { data: { id: 'beat-1', title: 'Test', output_path: null }, error: null } })
  await assert.rejects(call('GET', '/api/beats/beat-1/download', { db: unfinished, user: me }), { status: 409 })
})

test('deleting a beat that isn\'t yours gives a 404', async () => {
  const db = fakeDb({ beats: { data: null, error: null } })
  await assert.rejects(call('DELETE', '/api/beats/beat-1', { db, user: me }), { status: 404 })
})

// simple success cases

test('you can change your username', async () => {
  const db = fakeDb({ users: { data: { id: me.id, username: 'new_name' }, error: null } })
  const { status, body } = await call('PATCH', '/api/profile', { body: { username: '  new_name  ' }, db, user: me })

  assert.equal(status, 200)
  assert.equal(body.username, 'new_name')
  // the extra spaces are trimmed before saving
  assert.deepEqual(db.queries[0].steps[0], ['update', { username: 'new_name' }])
})

test('you can delete your own sound', async () => {
  const db = fakeDb({ sounds: { data: soundRow(), error: null } })
  const { status } = await call('DELETE', '/api/sounds/sound-1', { db, user: me })

  assert.equal(status, 204)
  // the first query finds the sound and the second one deletes it
  assert.deepEqual(db.queries[1].steps, [['delete'], ['eq', 'id', 'sound-1']])
})

test('a missing sound gives a 404', async () => {
  const db = fakeDb({ sounds: { data: null, error: null } })
  await assert.rejects(call('GET', '/api/sounds/sound-1/playback', { db }), { status: 404 })
})

test('beats list only asks for your beats and shows the length in seconds', async () => {
  const beatRow = { id: 'beat-1', user_id: me.id, title: 'Test beat', duration_in_ms: 2500, sounds_beats: [] }
  const db = fakeDb({ beats: { data: [beatRow], error: null } })
  const { status, body } = await call('GET', '/api/beats', { db, user: me })

  assert.equal(status, 200)
  assert.equal(body[0].duration_seconds, 2.5)
  assert.deepEqual(db.queries[0].steps[1], ['eq', 'user_id', me.id])
})

test('you can rename your own beat', async () => {
  const db = fakeDb({ beats: { data: { id: 'beat-1', title: 'New title' }, error: null } })
  const { status, body } = await call('PATCH', '/api/beats/beat-1', { body: { title: 'New title' }, db, user: me })

  assert.equal(status, 200)
  assert.equal(body.title, 'New title')
  assert.deepEqual(db.queries[0].steps[0], ['update', { title: 'New title' }])
})
