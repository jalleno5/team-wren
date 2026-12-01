// connects to supabase as the person who sent the request

import {createClient} from '@supabase/supabase-js'
import { HttpError } from './http.js'

// process.env holds values from .env.local
const SUPABASE_URL = process.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY
// no VITE_ in front so vite never puts it in the browser code
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY

const missing = [
  ['VITE_SUPABASE_URL', SUPABASE_URL],
  ['VITE_SUPABASE_ANON_KEY', SUPABASE_ANON_KEY],
  ['SUPABASE_SECRET_KEY', SUPABASE_SECRET_KEY],
].filter(([, value]) => !value).map(([name]) => name)

if (missing.length) {
  throw new Error(
    `Missing ${missing.join(', ')} in .env.local. ` +
    'Copy the values from Supabase Dashboard > Project Settings > API; do not include # comments after the equals sign.'
  )
}

try {
  const url = new URL(SUPABASE_URL)
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error()
} catch {
  throw new Error('VITE_SUPABASE_URL in .env.local must be a complete http:// or https:// URL')
}

// skips rls, only for things no logged in user owns: the beat worker and guest beats
// routes must check who is asking themselves before using this
export const admin = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
})

// pulls out user token (frontend sends the header "Authorization: Bearer <token>")
function readToken(request) {
    const [scheme, token] = (request.headers.authorization ?? '').split(' ')
    return scheme === 'Bearer' && token ? token : null
}

// returns { db, user }
// db is a superbase client that acts as this user or as a gust
// user is the logged-in user, null for guest
export async function connectAs(request) {
    const token = readToken(request)
    const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        // server handles many people so don't save any one person's login
        auth: { persistSession: false, autoRefreshToken: false },
        // attach user's token to every database/storage request this client makes
        global: token ? { headers: { Authorization: `Bearer ${token}` } } : undefined,
    })

    if (!token) return {db, user:null}

    //ask supabase is this token real and whose is it (JWT check)
    const {data, error} = await db.auth.getUser(token)
    if (error || !data.user) {
        throw new HttpError(401, 'Your session has expired. Please sign in again.')
    }
    return { db, user: data.user }
}

