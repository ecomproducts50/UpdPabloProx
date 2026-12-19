# Pablo

Node server that hosts the Pablo page. It runs two web proxies side by side:

- **Ultraviolet** (with Epoxy and a Wisp tunnel), the default.
- **Scramjet** (with libcurl and the same Wisp tunnel), used automatically if Ultraviolet glitches.

In Settings → Proxy you can pick which one is the Primary Proxy, and turn the automatic switch to the other one on or off.

## Features

- **Games** button next to Settings (controller icon). It shows every game in the GN Math library (about 900) as a grid of rounded cover squares, with a search box and a library dropdown at the top right (All by default). Click a game to play it right on the page. Games load straight from GitHub and jsDelivr in the player's browser, not through the proxy, so there is nothing extra to host. Each game runs in a sandboxed frame, with small stand-ins for storage and cookies so games that expect them don't crash (saves last until the game is closed). Unity games work in it. If a game will not start or save, the shield button on its bar turns on Compatibility mode. To add another library later, add an entry to `LIBS` in `public/index.html`.
- **Anti-redirect** (Settings → "Anti-redirect", on by default; rebuilt from scratch in one small script at the top of `public/index.html`): it uses the browser's own "Leave site?" prompt for closing the tab, reloading, typing a new address, and the Back and Forward arrows. It is armed from the very first moment, the opening screen included, and it reads the saved setting every time it decides, so turning it off in Settings takes effect right away. Chrome decides when its prompt may appear (it needs at least one click or key press on the page, and its wording can't be changed). A page that tries to send the tab somewhere by itself (a script, a meta refresh, a form, a frame) is stopped and a box asks first, even with no click. The regular prompt style (the default) is the browser's "Leave site? Changes you made may not be saved." The other style, chosen in Settings → Prompt style, adds an on-page "Leave without saving changes?" box when Back is pressed and for the reload keys. The panic key, "Leave this tab on the panic URL" and the about:blank launcher are never asked about (the about:blank copy asks before it is closed). Older saved "off" settings, and a saved "other" style, are switched back to on and regular once.
- **Tab cloak** presets use each site's real icon and title. You can also type an icon URL or upload an image for a custom icon.
- **Addresses**: `/` (and any address that isn't one of the three below) shows the placeholder, `public/intro.html` (currently the Learning Pathways page), and it stays there; there is no timer. `/l` is the front page, `/g` is Games and `/s` is Settings. Pressing Games or Settings changes the address to `/g` or `/s`, and closing them goes back to `/l`. Loading `/g` or `/s` directly opens that page. These changes don't add history entries, so Back and Forward still leave the site (and the anti-redirect asks). The about:blank and blob launchers open `/l`. The placeholder can be clicked and its text highlighted; text is not selectable anywhere else, except the input boxes. To use a different placeholder, replace `public/intro.html` with a single self-contained HTML file. The addresses are set at the top of the `<body>` and near the end of the script in `public/index.html`.
- **Lazy loading**: the proxy engines are not part of the page. Nothing from Ultraviolet or Scramjet loads when the placeholder, the front page, Games or Settings open. The first time the search bar (or the address bar in the viewer) is clicked or typed in, only the primary proxy starts loading, so it is usually ready by the time you search. The backup proxy loads only if it is needed. Searching without touching the bar still works, because the proxy then starts on demand. With the proxy turned off in Settings, nothing loads. The Games page is lazy too: its code is a separate file, `public/games.js`, that only loads the first time Games is pressed (or `/g` is opened), and the game list and covers only load then, from GN Math's public hosts, never from this server. A game itself only loads when you click its cover. The big library files (`/uv/`, `/scramjet/`, `/libcurl/` and similar) are sent with a one-day browser cache (`server.js`), so repeat visits don't download them again.
- **Text as images** (Settings → Appearance → "Show text as images", on by default; reload the page to apply): every word on the front page, Games and Settings, in pop-ups, toasts and the viewer bar, is drawn as a small image placed in the page, so there is no real text to select, copy or search. Buttons, links and boxes work as usual. Text you type in a box is drawn as an image too: the box still holds the real value, so the caret, selection, copy and paste work, but the letters you see are the image. The `/` placeholder is left as real text on purpose, and so is the invisible "Learning Easier, Study Buddy" line (front page, Games and Settings; it only shows when you select text near the bottom-left corner). Tooltips and drop-down lists are drawn by the page, and confirm boxes are in-page. Game and proxied-site content cannot be converted. Screen readers cannot read the page while this is on. If the browser can't draw the images, the page falls back to normal text by itself. The code is one inline script (`id="ti-engine"`) in `public/index.html`.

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
