// tests for the shared request/response helpers, run with npm run test:server

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { HttpError, matchPath, readJsonBody, sendJson } from '../http.js'

// a pretend request whose body arrives in the chunks given
const fakeRequest = (...chunks) => Readable.from(chunks.map((chunk) => Buffer.from(chunk)))

// a pretend response that remembers what was sent
function fakeResponse() {
  const sent = {}
  const response = {
    sent,
    writeHead(status, headers) { sent.status = status; sent.headers = headers; return response },
    end(body) { sent.body = body },
  }
  return response
}

test('HttpError keeps the status and message', () => {
  const error = new HttpError(404, 'Sound not found')
  assert.equal(error.status, 404)
  assert.equal(error.message, 'Sound not found')
  assert.ok(error instanceof Error)
})

test('readJsonBody turns an empty body into {}', async () => {
  assert.deepEqual(await readJsonBody(fakeRequest()), {})
})

test('readJsonBody parses json, even when it arrives in pieces', async () => {
  assert.deepEqual(await readJsonBody(fakeRequest('{"title":', '"Door slam"}')), { title: 'Door slam' })
})

test('readJsonBody rejects bad json with a 400', async () => {
  await assert.rejects(readJsonBody(fakeRequest('not json')), { status: 400 })
})

test('readJsonBody rejects bodies over 1 MB with a 413', async () => {
  const tooBig = 'a'.repeat(1024 * 1024 + 1)
  await assert.rejects(readJsonBody(fakeRequest(tooBig)), { status: 413 })
})

test('sendJson sends json with the right header', () => {
  const response = fakeResponse()
  sendJson(response, 201, { id: 'sound-1' })

  assert.equal(response.sent.status, 201)
  assert.deepEqual(response.sent.headers, { 'Content-Type': 'application/json' })
  assert.equal(response.sent.body, '{"id":"sound-1"}')
})

test('sendJson sends an empty response when there is no body', () => {
  const response = fakeResponse()
  sendJson(response, 204)

  assert.equal(response.sent.status, 204)
  assert.equal(response.sent.headers, undefined)
  assert.equal(response.sent.body, undefined)
})

test('matchPath matches exact paths', () => {
  assert.deepEqual(matchPath('/api/sounds', '/api/sounds'), {})
})

test('matchPath fills in :id values and decodes them', () => {
  assert.deepEqual(matchPath('/api/sounds/:id', '/api/sounds/abc'), { id: 'abc' })
  assert.deepEqual(matchPath('/api/sounds/:id', '/api/sounds/a%20b'), { id: 'a b' })
})

test('matchPath ignores a trailing slash', () => {
  assert.deepEqual(matchPath('/api/sounds', '/api/sounds/'), {})
})

test('matchPath returns null when the path is different', () => {
  assert.equal(matchPath('/api/sounds', '/api/beats'), null)
  assert.equal(matchPath('/api/sounds/:id', '/api/sounds'), null)
  assert.equal(matchPath('/api/sounds/:id', '/api/sounds/abc/playback'), null)
})
