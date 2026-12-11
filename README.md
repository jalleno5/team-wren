# Encore Description

Encore is a web app that turns user-selected or recorded sounds into a
short generated beat. 


# Running the App

-In order to run the app locally follow these steps:
1. Check that you have Python 3.12 installed and Node 22.22.2 or newer installed as well
  - Deactivate any virtual environments
  - To do this run the following in your terminal:
    py -3.12 --version
    node --version
  - If necessary get the required compatible versions. Certain dependencies require a certain version.

2. Open 2 new terminals in the project root.
  - One will be used to run the frontend and the other will be used to run the backend


3. Copy the example env and replace with the values provided by the team.
  - To copy it you can run:
    Copy-Item .env.example .env.local
  - Then simply replace the needed values.
  - The MUSIC_API_KEY can be generated randomly. Run this and paste the result into the env:
      node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"



4. In terminal 1:
  4.1 - run: npm ci
      - This installs the js dependencies for the app

  4.2 - run :
        py -3.12 -m venv Pattern_Testing\.venv
        & .\Pattern_Testing\.venv\Scripts\python.exe -m pip install --upgrade pip
        & .\Pattern_Testing\.venv\Scripts\python.exe -m pip install -r Pattern_Testing\requirements.txt
      - This creates the virtual environment for all of the music pattern generation. This may take a moment

  4.3 - run: 
        py -3.12 -m venv classify\.venv
        & .\classify\.venv\Scripts\python.exe -m pip install --upgrade pip
        & .\classify\.venv\Scripts\python.exe -m pip install -r classify\classify_requirements.txt
      - This creates the virtual environment for all of the sound classification. This may take a moment.

  4.4 :
    - With both the envs created run:
    (Resolve-Path .\Pattern_Testing\.venv\Scripts\python.exe).Path
    - Place the output of this into MUSIC_PYTHON in your env
    - Next run:
      (Resolve-Path .\classify\.venv\Scripts\python.exe).Path
    - Place the output of this into CLASSIFY_PYTHON in your env

  4.5 - With all the virtual environments created and everything installed now run:
        npm run api


5. In terminal 2:
  5.1 - run:
        npm run dev
      - click the local host link it provides and you should see the app. 
      - WARNING: First Generation may take a significantly longer time as the needed models are downloaded. 




Debugging:
  - If during beat generation the beat worker fails the first time it may be due to the music gen model download. insufficient space or slow connection may cause timeouts. 
  - If the issue persists it may be the OAuth token used to try and access Hugging face. In this kill the terminal where you ran "npm run api" and run this:
    $env:HF_HUB_DISABLE_IMPLICIT_TOKEN = "1"
    npm run api 
  - Generally beat generation and classification have some chance of failure. In the case where something isnt working just kill the terminal and restart it with "npm run api"
  - If it claims to already be running then run that in a new terminal