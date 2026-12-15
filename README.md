# Encore Description

Encore is a web app that turns user-selected or recorded sounds into a
short generated beat.

## Set up the environment (Windows and macOS)

1. From a fresh clone, open a terminal in the project root (the folder containing `package.json`). You'll need Node 22.22.2 or newer and Python 3.12. Check Node with `node --version`.
2. Create `.env.local` in the project root by running the command for your system.
   - **Windows (PowerShell)** — `Copy-Item .env.example .env.local`
   - **macOS (Terminal)** — `cp -n .env.example .env.local`
3. Open `.env.local` in your editor. Fill in `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `SUPABASE_SECRET_KEY` with the values provided by the team.
4. Generate a key for the local music service. Run this command in the terminal on either system.

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

   In `.env.local`, find the line `MUSIC_API_KEY=`, paste the printed key directly after the equals sign, and save the file. Keep this file private.

5. Install the JavaScript dependencies with `npm ci`. To run the app, continue with the Python setup for your system. To run only the automated tests, skip to [Running the tests](#running-the-tests).

## Windows setup (PowerShell)

1. Create the music and classifier virtual environments using Python 3.12. Check that both environments print `Python 3.12.x` before installing their dependencies.

   ```powershell
   py -3.12 -m venv Pattern_Testing\.venv
   py -3.12 -m venv classify\.venv
   & .\Pattern_Testing\.venv\Scripts\python.exe --version
   & .\classify\.venv\Scripts\python.exe --version
   ```

2. Install each worker's dependencies.

   ```powershell
   & .\Pattern_Testing\.venv\Scripts\python.exe -m pip install --upgrade pip
   & .\Pattern_Testing\.venv\Scripts\python.exe -m pip install -r Pattern_Testing\requirements.txt
   & .\classify\.venv\Scripts\python.exe -m pip install --upgrade pip
   & .\classify\.venv\Scripts\python.exe -m pip install -r classify\classify_requirements.txt
   ```

3. Run these commands. In `.env.local`, paste the first path after `MUSIC_PYTHON=` and the second after `CLASSIFY_PYTHON=`. Keep one line for each setting and save the file.

   ```powershell
   (Resolve-Path .\Pattern_Testing\.venv\Scripts\python.exe).Path
   (Resolve-Path .\classify\.venv\Scripts\python.exe).Path
   ```

## macOS setup (Terminal)

1. Create the music and classifier virtual environments using Python 3.12. Check that both environments print `Python 3.12.x`. The music worker needs an Apple silicon Python interpreter for the pinned PyTorch package, so the last command should print `arm64`. [PyTorch 2.8.0 macOS packages](https://pypi.org/project/torch/2.8.0/#files)

   ```sh
   python3.12 -m venv Pattern_Testing/.venv
   python3.12 -m venv classify/.venv
   Pattern_Testing/.venv/bin/python --version
   classify/.venv/bin/python --version
   Pattern_Testing/.venv/bin/python -c 'import platform; print(platform.machine())'
   ```

2. Install each worker's dependencies.

   ```sh
   Pattern_Testing/.venv/bin/python -m pip install --upgrade pip
   Pattern_Testing/.venv/bin/python -m pip install -r Pattern_Testing/requirements.txt
   classify/.venv/bin/python -m pip install --upgrade pip
   classify/.venv/bin/python -m pip install -r classify/classify_requirements.txt
   ```

3. Print the two settings below. In `.env.local`, replace the existing `MUSIC_PYTHON` and `CLASSIFY_PYTHON` entries with the printed lines, keeping one entry for each. Save the file.

   ```sh
   printf 'MUSIC_PYTHON="%s/Pattern_Testing/.venv/bin/python"\n' "$PWD"
   printf 'CLASSIFY_PYTHON="%s/classify/.venv/bin/python"\n' "$PWD"
   ```

## Running the app (Windows and macOS)

1. In the first terminal, run `npm run api` to start the backend and its workers. Keep it running.
2. Open a second terminal in the project root and run `npm run dev` to start the frontend. Open the local URL it prints.

Run only one API instance across laptops that share the same Supabase project so job status checks reach the worker that created the local files. Each beat requires at least two percussion sounds. Each user account can generate two beats per hour.

### Debugging

The first beat can take longer while the music models download. If generation times out, check your available disk space and internet connection. If generation or classification fails, stop the backend with Ctrl+C and restart it with `npm run api`. If it reports that it is already running, close that terminal and restart it in a new one.

If the issue persists because of a Hugging Face token, stop the backend with Ctrl+C and restart it using the command for your system.

**Windows (PowerShell)**

```powershell
$env:HF_HUB_DISABLE_IMPLICIT_TOKEN = "1"
npm run api
```

**macOS (Terminal)**

```sh
HF_HUB_DISABLE_IMPLICIT_TOKEN=1 npm run api
```

## Running the tests

After the shared environment setup, run both commands from the project root on Windows or macOS. You can leave the app servers stopped.

```sh
npm run test:run     # Frontend tests
npm run test:server  # Backend tests
```

To rerun frontend tests as you edit, use `npm test`. Press Ctrl+C to stop. The email sign-in and sign-out tests are skipped unless you set both `VITE_SUPABASE_TEST_EMAIL` and `VITE_SUPABASE_TEST_PASSWORD` for a dedicated test account in `.env.test.local`.
