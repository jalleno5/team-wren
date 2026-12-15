# Encore

Encore is a web app that turns user-selected or recorded sounds into a short generated beat.

## Running the app on Windows

Open two PowerShell windows in the project root. Use the first for setup and the backend, and the second for the frontend. Deactivate any active virtual environments first.

1. Check that you have Python 3.12, Node 22.22.2 or newer, and Git. Install any that are missing, since some dependencies need these versions.

   ```powershell
   py -3.12 --version
   node --version
   git --version
   ```

2. In the first terminal, install the JavaScript dependencies. For a new checkout, copy the environment template and fill in the team's Supabase values in `.env.local`. The last command generates a value to paste into `MUSIC_API_KEY`.

   ```powershell
   npm ci
   if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

3. Create the music and classifier environments and install each worker's dependencies. This may take a while.

   ```powershell
   py -3.12 -m venv Pattern_Testing\.venv
   .\Pattern_Testing\.venv\Scripts\python.exe -m pip install --upgrade pip
   .\Pattern_Testing\.venv\Scripts\python.exe -m pip install -r Pattern_Testing\requirements.txt

   py -3.12 -m venv classify\.venv
   .\classify\.venv\Scripts\python.exe -m pip install --upgrade pip
   .\classify\.venv\Scripts\python.exe -m pip install -r classify\classify_requirements.txt
   ```

4. Print the two settings below. In `.env.local`, replace the existing `MUSIC_PYTHON` and `CLASSIFY_PYTHON` entries with the printed lines, keeping one entry for each. Keep the single quotes so the backslashes are read correctly.

   ```powershell
   "MUSIC_PYTHON='$PWD\Pattern_Testing\.venv\Scripts\python.exe'"
   "CLASSIFY_PYTHON='$PWD\classify\.venv\Scripts\python.exe'"
   ```

5. Start the backend in the first terminal. Run one API instance across laptops that share the same Supabase project so job status checks reach the worker that created the local files.

   ```powershell
   npm run api
   ```

6. Start the frontend in the second terminal and open the local URL it prints. The first beat can take longer while the music models download.

   ```powershell
   npm run dev
   ```

If the first generation fails, the cause may be a saved Hugging Face token. Stop the backend with Ctrl+C and restart it in the first terminal with this setting.

```powershell
$env:HF_HUB_DISABLE_IMPLICIT_TOKEN = "1"
npm run api
```

## Running the app on macOS

Open two Terminal windows in the project root. Use the first for setup and the backend, and the second for the frontend.

1. Check that you have Python 3.12, Node 22.22.2 or newer, and Git. Use an Apple silicon Python interpreter for the pinned PyTorch package. The last command should print `arm64`. [PyTorch 2.8.0 macOS packages](https://pypi.org/project/torch/2.8.0/#files)

   ```sh
   python3.12 --version
   node --version
   git --version
   python3.12 -c 'import platform; print(platform.machine())'
   ```

2. In the first terminal, install the JavaScript dependencies. For a new checkout, copy the environment template and fill in the team's Supabase values in `.env.local`. The last command generates a value to paste into `MUSIC_API_KEY`.

   ```sh
   npm ci
   cp -n .env.example .env.local
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

3. Create the music and classifier environments and install each worker's dependencies.

   ```sh
   python3.12 -m venv Pattern_Testing/.venv
   Pattern_Testing/.venv/bin/python -m pip install --upgrade pip
   Pattern_Testing/.venv/bin/python -m pip install -r Pattern_Testing/requirements.txt

   python3.12 -m venv classify/.venv
   classify/.venv/bin/python -m pip install --upgrade pip
   classify/.venv/bin/python -m pip install -r classify/classify_requirements.txt
   ```

4. Print the two settings below. In `.env.local`, replace the existing `MUSIC_PYTHON` and `CLASSIFY_PYTHON` entries with the printed lines, keeping one entry for each. The API uses these paths directly.

   ```sh
   printf 'MUSIC_PYTHON="%s/Pattern_Testing/.venv/bin/python"\n' "$PWD"
   printf 'CLASSIFY_PYTHON="%s/classify/.venv/bin/python"\n' "$PWD"
   ```

5. Start the backend in the first terminal. Run one API instance across laptops that share the same Supabase project so job status checks reach the worker that created the local files.

   ```sh
   npm run api
   ```

6. Start the frontend in the second terminal and open the local URL it prints. The first beat can take longer while the music models download.

   ```sh
   npm run dev
   ```

If the first generation fails because of the Hugging Face token issue described above, stop the backend with Ctrl+C and restart it in the first terminal with this setting.

```sh
HF_HUB_DISABLE_IMPLICIT_TOKEN=1 npm run api
```

## Troubleshooting

- **The first beat fails:** The music model download may have timed out. Check your disk space and connection, then try again. If it keeps failing, use the Hugging Face setting in the section for your system.
- **Beat generation or classification stops working:** Stop the backend with Ctrl+C and restart it with `npm run api`.
- **The API says it is already running:** Close that terminal and run `npm run api` in a new one.
- **Job status checks return 404:** Make sure only one laptop is running the API. Job IDs are shared through Supabase, but the job files stay on the laptop that created them.

## Beat limits

- Guests can generate 2 beats per hour. Signing in removes this limit.
- A beat made from one sound needs that sound to be percussion. A beat with multiple sounds needs at least 2 percussion sounds.
