// dev only stand ins for the python classifier and music worker
// turn on with DEV_FAKE_GENERATION=true in .env.local so you only need npm run api + npm run dev
// every beat comes back as placeholder-beat.wav and every sound is classified as percussion

import { readFile } from 'node:fs/promises'

export const FAKE_GENERATION = process.env.DEV_FAKE_GENERATION === 'true'

// a deployed server must never hand real users the fake beat
if (FAKE_GENERATION && process.env.NODE_ENV === 'production') {
  throw new Error('DEV_FAKE_GENERATION is for local development only, remove it from the production env')
}

export const FAKE_CATEGORY = 'percussion'

const PLACEHOLDER_FILE = new URL('./placeholder-beat.wav', import.meta.url)

// pretends to be the python music worker, same paths and answers as Pattern_Testing/api.py
// so the real worker code in generation.js runs unchanged (leases, upload, finishing the beat)
export async function fakeMusicRequest(path, { method = 'GET', body } = {}) {
  // POST /music/jobs, the real worker uses the beat id as the job id
  if (method === 'POST') return { json: async () => ({ id: body.job_id }) }

  // GET /music/jobs/:id/artifacts/rendered, the finished wav
  if (path.endsWith('/artifacts/rendered')) {
    const bytes = await readFile(PLACEHOLDER_FILE)
    return { arrayBuffer: async () => bytes }
  }

  // GET /music/jobs/:id, always done right away
  return { json: async () => ({ status: 'completed', result: { artifacts: { rendered: 'placeholder-beat.wav' } } }) }
}
