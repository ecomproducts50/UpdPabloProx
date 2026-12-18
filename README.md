# Pablo Prox

Node server that hosts the Pablo Prox page. It runs two web proxies side by side:

- **Ultraviolet** (with Epoxy and a Wisp tunnel), the default.
- **Scramjet** (with libcurl and the same Wisp tunnel), used automatically if Ultraviolet glitches.

In Settings → Proxy you can pick which one is the Primary Proxy, and turn the automatic switch to the other one on or off.

## Features

- **Games** button next to Settings (controller icon). It shows every game in the GN Math library (about 900) as a grid of rounded cover squares, with a search box and a library dropdown at the top right (All by default). Click a game to play it right on the page. Games load straight from GitHub and jsDelivr in the player's browser, not through the proxy, so there is nothing extra to host. Each game runs in a sandboxed frame, with small stand-ins for storage and cookies so games that expect them don't crash (saves last until the game is closed). Unity games work in it. If a game will not start or save, the shield button on its bar turns on Compatibility mode. To add another library later, add an entry to `LIBS` in `public/index.html`.
- **Anti-redirect** (Settings → "Anti-redirect", on by default; rebuilt from scratch in one small script at the top of `public/index.html`): it uses the browser's own "Leave site?" prompt for closing the tab, reloading, typing a new address, and the Back and Forward arrows. It is armed from the very first moment, the opening screen included, and it reads the saved setting every time it decides, so turning it off in Settings takes effect right away. Chrome decides when its prompt may appear (it needs at least one click or key press on the page, and its wording can't be changed). A page that tries to send the tab somewhere by itself (a script, a meta refresh, a form, a frame) is stopped and a box asks first, even with no click. Prompt style "Browser prompt + Leave without saving changes?" adds an on-page "Leave without saving changes?" box when Back is pressed, and for the reload keys. The panic key, "Leave this tab on the panic URL" and the about:blank launcher are never asked about (the about:blank copy asks before it is closed). Older saved "off" settings are switched to on once.
- **Tab cloak** presets use each site's real icon and title. You can also type an icon URL or upload an image for a custom icon.
- The placeholder opening (`public/intro.html`, currently the Learning Pathways page) shows for 2.5 seconds. You can click and use it while it is up, and its text can be highlighted. Text is not selectable anywhere else, except the input boxes. To change the length, edit the `2100` in `public/index.html` (that number plus 400 ms of fade is the total). To use a different placeholder, replace `public/intro.html` with a single self-contained HTML file.

## Run locally

```
npm install
npm start
```

Open http://localhost:8080 in a Chromium based browser. The port comes from the `PORT` environment variable and defaults to 8080.

## Deploy from GitHub

There is no build step. Any Node 20+ host works:

- **Railway**: push this folder to a GitHub repo, create a new project from the repo, and deploy. Railway sets `PORT` and runs `npm install` then `npm start` on its own.
- **Render**: create a Web Service from the repo (Build: `npm install`, Start: `npm start`), or use `render.yaml`.
- **Bonto or another Node host**: set the build command to `npm install` and the start command to `npm start`.

Commit `package-lock.json` along with the rest so the host installs the same versions. Do not commit `node_modules` (it is in `.gitignore`).

The page needs HTTPS (or localhost) for the service workers, which these hosts provide. The host must also allow WebSocket connections, since the Wisp tunnel is at `/wisp/`.

## How it is wired

| Path | What |
| --- | --- |
| `/uv/` | Ultraviolet files and its service worker (`/uv/sw.js`, scope `/uv/`) |
| `/sj-sw.js` | Scramjet service worker (scope `/`) |
| `/scramjet/`, `/controller/` | Scramjet core and controller |
| `/libcurl/`, `/epoxy/`, `/baremux/` | Transports and the bare-mux worker |
| `/wisp/` | Wisp WebSocket tunnel |

## If the site says "Not Found"

1. Open `https://your-site/healthz`. If it says `ok`, the server is fine and the problem is elsewhere. If it still says Not Found, your host is not reaching the server.
2. Check the GitHub repo. Its top level must show `package.json`, `server.js` and the `public` folder directly. If they are inside another folder (for example `pablo-prox/`), either move them up or set the host's Root Directory to that folder.
3. Check the host's deploy log. The start command must be `npm start`, and the port must be the one the host gives the app (`PORT`, or `SERVER_PORT` on some panel hosts).

## Notes

- The Wisp server (`wisp-server-node`) does not stop clients from reaching private or internal addresses. If your host has an internal network you care about, consider switching to `@mercuryworkshop/wisp-js` and blocking private ranges.
- The Games page needs the player's network to reach `cdn.jsdelivr.net` or `raw.githubusercontent.com`. If a network blocks both, the grid shows a "Couldn't load the games" message with a Try again button.
- Compatibility mode runs a game with the same origin as this site, so only use it for games you trust.
