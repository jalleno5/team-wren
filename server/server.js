// start with npm run api

import { createServer } from 'node:http'
import { HttpError, readJsonBody, sendJson } from './http.js'
import { connectAs } from './supabase.js'
import { findRoute } from './routes.js'
import { startBeatWorker } from './worker.js'
import { startClassifier, usesLocalClassifier } from './classifier-process.js'
import { ensureLocalMusicWorker, usesLocalMusicWorker } from './music-process.js'

// most hosts give the port in PORT, API_PORT still works for local
const PORT = Number(process.env.PORT || process.env.API_PORT) || 3001

// which websites may call the api, comma separated like "https://encore.vercel.app,http://localhost:5173"
// left empty (local dev) any site is allowed
const ALLOWED_ORIGINS = (process.env.CORS_ORIGIN ?? '').split(',').map((origin) => origin.trim()).filter(Boolean)

// set TRUST_PROXY=true when the api runs behind a host's proxy (render, railway, fly)
// then every request comes from the proxy's ip and the real one is in x-forwarded-for
const TRUST_PROXY = process.env.TRUST_PROXY === 'true'

// the ip of whoever sent the request, used for the guest beats per hour limit
function clientIp(request) {
    if (TRUST_PROXY) {
        // the proxy adds the real ip to the end of the list, earlier entries can be faked by the sender
        const forwarded = String(request.headers['x-forwarded-for'] ?? '').split(',').map((ip) => ip.trim()).filter(Boolean)
        if (forwarded.length) return forwarded[forwarded.length - 1]
    }
    return request.socket.remoteAddress
}

// createServer runs this function once for every request that comes in
const server = createServer(async (request, response) => {

    // only answer browsers on the allowed sites, others get no cors header so the browser blocks them
    const origin = request.headers.origin
    if (ALLOWED_ORIGINS.length === 0) {
        response.setHeader('Access-Control-Allow-Origin', '*')
    } else if (origin && ALLOWED_ORIGINS.includes(origin)) {
        response.setHeader('Access-Control-Allow-Origin', origin)
    }
    // the answer depends on the origin so caches shouldn't share it between sites
    response.setHeader('Vary', 'Origin')

    // allowed because the frontend sends them
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS')
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Guest-Job-Token')

    //browsers send an OPTIONS "may I" request before the real request, accept
    if (request.method === 'OPTIONS') return sendJson(response, 204)

    const url = new URL(request.url, `http://localhost:${PORT}`)
    let status = 500

    try {
        // figures out what route this is
        const route = findRoute(request.method, url.pathname)
        if (!route) throw new HttpError(404, `No endpoint for ${request.method} ${url.pathname}`)
        
        // read json body and connect to supabase as whoever sent this
        const body = await readJsonBody(request)
        const { db, user } = await connectAs(request)

        // run the route it returns {status, body}
        const result = await route.handler({
            params: route.params,
            query: Object.fromEntries(url.searchParams),
            body,
            db,
            user,
            // guests send this to prove a beat is theirs
            guestToken: request.headers['x-guest-job-token'] || null,
            // for the guest beats per hour limit
            ip: clientIp(request),
        })
        status = result.status
        sendJson(response, result.status, result.body)
    } catch (error) {
        // show httperrors messages
        status = error instanceof HttpError ? error.status : 500
        if (status === 500) console.error(error)
        sendJson(response, status, {
            error: status === 500 ? 'Something went wrong on the server' : error.message,
        })
    }

    console.log(`${request.method} ${url.pathname} -> ${status}`)
})

server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
        console.error(`Port ${PORT} is already in use. Stop the existing API process before running npm run api again.`)
        process.exit(1)
    }
    throw error
})

server.listen(PORT, () => {
    console.log(`API running at http://localhost:${PORT}`)
    if (usesLocalClassifier(process.env.CLASSIFY_WORKER_URL)) {
        console.log('Starting local classifier behind POST /api/classify')
        startClassifier()
    }
    if (usesLocalMusicWorker(process.env.MUSIC_WORKER_URL)) {
        ensureLocalMusicWorker().catch((error) => console.error('Could not start the local music generator:', error.message))
    }
    startBeatWorker()
})
