# Encore — frontend integration prototype

React + TypeScript screens for a sound-to-beat workflow backed by the Node API, Supabase, and the classification and music-generation workers.

## Run locally

Use Node.js 22.12+ and npm.

```sh
npm ci
npm run api
npm run dev
```

Copy `.env.example` to `.env.local`. Before starting the API, fill in `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `SUPABASE_SECRET_KEY` from **Supabase Dashboard → Project Settings → API**. Set one server-only `MUSIC_API_KEY`. Install `Pattern_Testing/requirements.txt` into a dedicated Python environment and set `MUSIC_PYTHON` to that environment's absolute Python executable. When `MUSIC_WORKER_URL` points to local port 8000, `npm run api` validates that interpreter and supervises the music generator behind `POST /api/beats`; no second API command is required. Install `classify/classify_requirements.txt` into `classify/.venv`; when `CLASSIFY_WORKER_URL` points to local port 8001, the same Node API supervises the classifier behind `POST /api/classify`. The browser therefore uses only the Node `/api` surface on port 3001. During development Vite proxies `/api` to that process. The UI reports API failures and does not substitute fixture records. Each route can also be opened directly:

- `/login`
- `/library`
- `/parameters`
- `/beat`
- `/beats`
- `/how-to`
- `/profile`

`npm run build` produces a static build; `npm run preview` serves it. Google sign-in requires Supabase configuration, while guest mode remains available without it. Fonts are bundled locally.

## Included interactions

Screen navigation, session-scoped sound selection, API-backed library search, info tooltips, and responsive layouts are included. The Parameters step remains locked until at least one sound is selected, and Listen & export remains locked until generation succeeds. Microphone recording requests browser permission, counts down from three, captures 1.5 seconds with `MediaRecorder`, and provides a named local review before the signed-upload adapter is called. The beat page polls queued jobs and enables playback/download when the backend supplies the required URLs.

Recorded sounds can be trimmed by dragging the left and right edges of the waveform before saving; the handles also support arrow-key adjustment. On save, the browser decodes the recording, extracts only that selection, and encodes a PCM WAV blob, so unselected audio is never passed to the upload adapter. Supabase is used only for authentication in the browser. Profile, sound, report, and beat data goes through the typed `/api` client. The chosen report reason is sent as `description`, and the API stores it in `sound_reports.reason`.

The sign-in screen also offers guest mode. Guests can browse and select up to four community sounds and generate/listen to a beat, while private sounds, recording, reporting, Profile, and direct download open a sign-in prompt.

Signed-in users can reopen, monitor, download, and delete their own generated beats from the My beats page.

Moving from Sounds to Parameters classifies each selected sample into a beat-specific role: Percussion, Rhythmic, Melodic, Ambient, or Transition. The Parameters screen lets the user name the beat, override each result, and choose a 1–30 second duration before generation. Beat names remain editable on the output page. Generation sends the title, tempo/speed, genre, duration, and every selected sound paired with its category.

## Backend requirements

The API in `server/` provides sound uploads, classification forwarding, profiles, guest/member beats, claims and signed playback/downloads. A background worker submits real generation to the Python music service and stores the rendered WAV in the private `beats` bucket. Configure the services and apply the generation migration before running; see [integration setup](docs/integration.md#real-generation-after-the-background-worker-merge).

Workflow state is session-scoped and no IndexedDB or durable browser database is used. Prior browser-local records from earlier iterations are not read, modified, or cleared.

## Building functionality separately

`src/model.ts` contains presentation types and parameter options, `src/audio.ts` derives volume waveforms from decoded audio, and `src/services.ts` defines the API contracts. See [docs/integration.md](docs/integration.md) for the integration behavior.

## Testing policy

Tests use Vitest and live in `src/__tests__/`; they are written by hand by the team. Run them with `npm test` (watch mode) or `npm run test:run` (once). CI only installs dependencies and builds the app.

Run `npm run test:server` for the beat worker and generation helper tests.
These use Node's test runner with mocked Supabase and worker calls.

## Team contribution rules

- Main is protected; use a feature branch and a pull request.
- Obtain at least one teammate approval and passing CI before merging; keep the branch up to date.
- Mention the Jira issue title in the PR description.
- For AI-assisted PRs, add a log under `ai_logs/` using `ai_logs/example.MD`: full chat history, tool/model, available usage/cost information, and **takeaways written manually by the contributor**. Do not invent unavailable usage data or have AI write the personal reflection.
- Review teammates’ PRs within a day or so.

## Typography

Font families are defined once in `src/styles.css`. `src/main.tsx` bundles Inter at weights 400 through 800. Numeric accents use a system monospace stack and need no downloaded font. Keep new stylesheet weights aligned with these imports.
