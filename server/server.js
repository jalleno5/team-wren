// start with npm run api

import { createServer } from 'node:http'
import { HttpError, readJsonBody, sendJson } from './http.js'
import { connectAs } from './supabase.js'
import { findRoute } from './routes.js'
import { startBeatWorker } from './worker.js'
import { startClassifier, usesLocalClassifier } from './classifier-process.js'
import { ensureLocalMusicWorker, usesLocalMusicWorker } from './music-process.js'

const PORT = Number(process.env.API_PORT) || 3001

// createServer runs this function once for every request that comes in
const server = createServer(async (request, response) => {
    
    // allowed because the frontend sends them
    response.setHeader('Access-Control-Allow-Origin', '*')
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
            ip: request.socket.remoteAddress,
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
