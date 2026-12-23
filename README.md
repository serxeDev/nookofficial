# Nook

A task board, handwritten notes, quick links and a pomodoro timer with a 3D room.
Node.js + Express, Firebase, plain JavaScript, Tailwind CSS and three.js.

Open http://localhost:3000 for the landing page, and `#/dashboard` for the app itself.

## Run it

    npm install
    npm start

Open http://localhost:3000. Use `npm run dev` while editing; it rebuilds styles and restarts the server.

## Backups

Settings has **Export my data** and **Import a backup**. A backup is one JSON file holding your tasks, notes, link groups, focus sessions and settings. Importing can either replace everything or add to what you already have. The file is plain text, so it can be read, edited and kept anywhere.

## Sounds

Settings has a **Clicks and hovers** group. Turn on *Interface sounds* and every button press and pointer hover makes a small sound, generated in code. The volume slider sets how loud they are. The browser only allows sound after the first click, so the hover sound joins in from then on.

## The version

The version lives in `package.json` and nowhere else. The server reads it and hands it to the browser through `/api/config`, so the build bar and the package can never disagree. Change the version in `package.json` and the app shows the new one.

## The build bar

Under the buttons in the hero of the landing page, and in the About part of Settings, there is a bar with the developer's picture, the version and the maker's logo. The images live in `public/images/`.

## The background dots

Settings has a **Dotted background** switch under Appearance. Turn it off and the dotted pattern behind everything disappears. The dots stay faint either way, so they never fight with the text.

## The landing page

The front door at `/` has a hero with the live 3D room, then features, how it works and questions, each on a screen of its own. Section links look like `#/#features`, so they do not fight with the app's own routes.

## Login is off for now

The Firebase, email and reCAPTCHA lines in `.env` are commented out, so the app opens straight away and keeps everything in the browser. To bring login back, remove the `# ` in front of those lines, do the steps below and restart.

## Finish the Firebase setup

Settings and keys go in `.env` (see `.env.example`). In the Firebase console:

1. **Project settings > Service accounts > Generate new private key.** Save the file in this folder as `service-account.json`, then restart. The server needs it to create accounts and change passwords. It gives full access to the project, so never share or commit it.
2. **Realtime Database > Rules:** paste `database.rules.json` and publish. Each person can then only reach their own data, and only with a confirmed email.
3. **Authentication > Sign-in method:** enable **Email/Password** and **Google**.
4. When the site goes online, add its domain under **Authentication > Settings > Authorized domains** and to the reCAPTCHA key.

"Use on this device" works without any of this. That data stays in the browser and does not move into an account.

## Emailed codes

Create account and Forgot password email a 6-digit code. A code works once, lasts 10 minutes and dies after 5 wrong tries. Codes are held in memory, so restarting the server cancels them, and the app must run as a single server process. If it runs behind a proxy, set Express's `trust proxy` so the per-address limits see the real visitor.

Run the tests with `npm test`.

## Where things are

- `server.js`: serves the app and hands the Firebase config to the browser
- `server/`: emailed codes, Gmail, reCAPTCHA and Firebase accounts
- `database.rules.json`: who can read and write what
- `src/input.css`: colours, fonts and components
- `public/js/store.js`: all saving and syncing, Firebase or local
- `public/js/data-io.js`: the backup file format, with no DOM in it
- `public/js/pages/data.js`: export and import buttons
- `public/js/pages/landing.js`: the landing page
- `public/js/loader.js`: the loading overlay
- `public/js/ui-sounds.js`: click and hover sounds
- `public/js/key-sounds.js`: typing sounds for notes, generated in code
- `server/open-link.js`: opens link groups in your default browser when the app runs on your computer
- `public/js/dither.js`: dotted background
- `public/js/timer.js`: pomodoro logic, runs on every page
- `public/js/room/`: the 3D room and character
- `public/js/pages/`: one file per page
