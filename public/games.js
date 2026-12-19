/* Games page code. Loaded on demand by index.html the first time Games is opened. It uses the page's own helpers ($, toast, loadScript). */
/* Every game from the libraries below, as a grid of covers. Games open right here, directly, not through the proxy. */
const LIBS = [
  {
    id: "gn", name: "GN Math",
    zones: ["https://cdn.jsdelivr.net/gh/gn-math/assets@main/zones.json", "https://raw.githubusercontent.com/gn-math/assets/main/zones.json"],
    covers: ["https://cdn.jsdelivr.net/gh/gn-math/covers@main", "https://raw.githubusercontent.com/gn-math/covers/main"],
    pages: ["https://cdn.jsdelivr.net/gh/gn-math/html@main", "https://raw.githubusercontent.com/gn-math/html/main"]
  }
];
const GCACHE = "nova-prox-gamecache-";
const GSANDBOX = "allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-pointer-lock allow-downloads allow-presentation";
const SAFE_FILE = /^[A-Za-z0-9._-]+$/;
let games = [], gLoading = null, playing = null, playCompat = false, playTok = 0;

async function getText(urls, ms) {
  let last;
  for (const u of urls) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
    try {
      const r = await fetch(u, { signal: ac.signal, referrerPolicy: "no-referrer" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.text();
    } catch (e) { last = e; } finally { clearTimeout(t); }
  }
  throw last || new Error("failed");
}
/* The catalog is data from the web, so only plain strings and safe file names are kept. */
function parseLib(lib, list) {
  const out = [], pre = "{HTML_URL}/", cpre = "{COVER_URL}/";
  if (!Array.isArray(list)) return out;
  for (const z of list) {
    if (!z || typeof z.name !== "string" || typeof z.url !== "string" || typeof z.cover !== "string") continue;
    if (!z.url.startsWith(pre) || !z.cover.startsWith(cpre)) continue;
    const page = z.url.slice(pre.length), cover = z.cover.slice(cpre.length);
    if (!SAFE_FILE.test(page) || !SAFE_FILE.test(cover) || page.includes("..") || cover.includes("..")) continue;
    const name = z.name.trim().slice(0, 80);
    if (!name || name.startsWith("[!]")) continue;
    out.push({ lib: lib.id, libName: lib.name, name, covers: lib.covers.map((b) => b + "/" + cover), pages: lib.pages.map((b) => b + "/" + page) });
  }
  return out;
}
async function loadLib(lib) {
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(GCACHE + lib.id)); } catch (e) {}
  const okCache = cached && Array.isArray(cached.d);
  if (okCache && Date.now() - cached.t < 12 * 36e5) { const a = parseLib(lib, cached.d); if (a.length) return a; }
  try {
    const list = JSON.parse(await getText(lib.zones, 20000));
    const items = parseLib(lib, list);
    if (!items.length) throw new Error("empty list");
    try { localStorage.setItem(GCACHE + lib.id, JSON.stringify({ t: Date.now(), d: list.filter((z) => z && typeof z.name === "string").map((z) => ({ name: z.name, cover: z.cover, url: z.url })) })); } catch (e) {}
    return items;
  } catch (e) {
    if (okCache) { const a = parseLib(lib, cached.d); if (a.length) return a; }
    throw e;
  }
}
function makeCard(g) {
  const b = document.createElement("button"); b.type = "button"; b.className = "gcard"; b.title = g.name;
  const ph = document.createElement("span"); ph.className = "gph"; ph.textContent = (g.name.match(/[A-Za-z0-9]/) || ["?"])[0].toUpperCase();
  const img = document.createElement("img"); img.alt = ""; img.loading = "lazy"; img.decoding = "async"; img.referrerPolicy = "no-referrer"; img.draggable = false;
  let i = 0;
  img.addEventListener("error", () => { if (++i < g.covers.length) img.src = g.covers[i]; else img.remove(); });
  img.src = g.covers[0];
  const n = document.createElement("span"); n.className = "gname"; n.textContent = g.name;
  b.append(ph, img, n);
  b.addEventListener("click", () => playGame(g, false));
  return b;
}
function filterGames() {
  const lib = $("glib").value, q = $("gsearch").value.trim().toLowerCase();
  let n = 0;
  for (const g of games) {
    const show = (lib === "all" || g.lib === lib) && (!q || g.name.toLowerCase().includes(q));
    g.el.hidden = !show; if (show) n++;
  }
  $("gcount").textContent = !games.length ? $("gcount").textContent : n ? n + (n === 1 ? " game" : " games") : "No games match.";
}
function ensureGames() {
  if (games.length || gLoading) return;
  $("gcount").textContent = "Loading games…"; $("gretryrow").hidden = true;
  gLoading = Promise.allSettled(LIBS.map(loadLib)).then((res) => {
    const all = res.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
    if (!all.length) throw new Error("none");
    all.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base", numeric: true }));
    const frag = document.createDocumentFragment();
    for (const g of all) { g.el = makeCard(g); frag.appendChild(g.el); }
    $("ggrid").textContent = ""; $("ggrid").appendChild(frag);
    games = all;
    const failed = LIBS.filter((l, i) => res[i].status !== "fulfilled").map((l) => l.name);
    filterGames();
    if (failed.length) $("gcount").textContent += ". Couldn't load: " + failed.join(", ") + ".";
  }).catch(() => {
    $("gcount").textContent = "Couldn't load the games. Check your connection and try again.";
    $("gretryrow").hidden = false;
  }).finally(() => { gLoading = null; });
}
function gmsg(text) { const m = $("gmsg"); m.textContent = text || ""; m.hidden = !text; }
/* Runs first inside every game frame. The frame is sandboxed (no same-origin), so storage/cookies/IndexedDB throw
   and third-party scripts (ads, analytics) fail with a masked "Script error." that Unity turns into a popup. */
function gameShim() {
  var swallow = function (e) { try { e.stopImmediatePropagation(); e.preventDefault(); } catch (x) {} };
  addEventListener("error", function (e) {
    if (e && e.message === "Script error." && !e.filename && !e.lineno && !e.error) swallow(e);
  }, true);
  addEventListener("unhandledrejection", function (e) {
    var r = e && e.reason;
    if (r && (r.name === "SecurityError" || /operation is insecure|sandboxed/i.test(String(r.message || r)))) swallow(e);
  }, true);
  function memStore() {
    var d = Object.create(null);
    var api = {
      getItem: function (k) { k = String(k); return k in d ? d[k] : null; },
      setItem: function (k, v) { d[String(k)] = String(v); },
      removeItem: function (k) { delete d[String(k)]; },
      clear: function () { d = Object.create(null); },
      key: function (i) { var ks = Object.keys(d); return i >= 0 && i < ks.length ? ks[i] : null; }
    };
    return new Proxy({}, {
      get: function (t, k) { if (typeof k === "symbol") return undefined; if (k === "length") return Object.keys(d).length; if (k in api) return api[k]; return k in d ? d[k] : undefined; },
      set: function (t, k, v) { d[String(k)] = String(v); return true; },
      deleteProperty: function (t, k) { delete d[String(k)]; return true; },
      has: function (t, k) { return k in api || k in d; },
      ownKeys: function () { return Object.keys(d); },
      getOwnPropertyDescriptor: function (t, k) { return k in d ? { value: d[k], enumerable: true, configurable: true, writable: true } : undefined; }
    });
  }
  ["localStorage", "sessionStorage"].forEach(function (n) {
    var bad = false;
    try { void window[n].length; } catch (e) { bad = true; }
    if (bad) { var m = memStore(); try { Object.defineProperty(window, n, { configurable: true, get: function () { return m; } }); } catch (e) {} }
  });
  var badCookie = false;
  try { void document.cookie; } catch (e) { badCookie = true; }
  if (badCookie) {
    var jar = Object.create(null);
    try {
      Object.defineProperty(document, "cookie", {
        configurable: true,
        get: function () { return Object.keys(jar).map(function (k) { return k + "=" + jar[k]; }).join("; "); },
        set: function (v) {
          var parts = String(v).split(";"), kv = parts[0], i = kv.indexOf("=");
          var name = (i < 0 ? "" : kv.slice(0, i)).trim(), val = i < 0 ? kv : kv.slice(i + 1), gone = false;
          for (var j = 1; j < parts.length; j++) {
            var a = parts[j].trim().toLowerCase();
            if (a.indexOf("expires=") === 0 && Date.parse(parts[j].trim().slice(8)) < Date.now()) gone = true;
            if (a.indexOf("max-age=") === 0 && parseInt(a.slice(8), 10) <= 0) gone = true;
          }
          if (gone) delete jar[name]; else jar[name] = val;
        }
      });
    } catch (e) {}
  }
  /* Games are shown from srcdoc, so document.URL is "about:srcdoc" and new URL(path, document.URL) throws
     (this is what breaks the Unity loader). Report the game's own base address instead. */
  try {
    var realURL = Object.getOwnPropertyDescriptor(Document.prototype, "URL").get;
    Object.defineProperty(document, "URL", { configurable: true, get: function () { var b = document.baseURI; return /^https?:/i.test(b) ? b : realURL.call(document); } });
  } catch (e) {}
  var opaque = false;
  try { opaque = self.origin === "null"; } catch (e) {}
  /* IndexedDB isn't available to a sandboxed frame. Games that need it (Unity/Emscripten) cope with a clean
     "can't open" error but crash on a thrown SecurityError, so hand them a version that always reports failure. */
  var noIDB = opaque;
  try { void window.indexedDB; } catch (e) { noIDB = true; }
  if (noIDB) {
    var failedOpen = function () {
      var r = { result: undefined, readyState: "pending", onsuccess: null, onerror: null, onupgradeneeded: null, onblocked: null, ls: {} };
      r.addEventListener = function (t, f) { (r.ls[t] = r.ls[t] || []).push(f); };
      r.removeEventListener = function () {};
      r.dispatchEvent = function () { return true; };
      setTimeout(function () {
        r.readyState = "done";
        try { r.error = new DOMException("IndexedDB is not available in this frame.", "UnknownError"); } catch (e) { r.error = new Error("IndexedDB is not available in this frame."); }
        var ev = { type: "error", target: r, currentTarget: r, preventDefault: function () {}, stopPropagation: function () {} };
        if (typeof r.onerror === "function") r.onerror.call(r, ev);
        (r.ls.error || []).forEach(function (f) { try { f.call(r, ev); } catch (e) {} });
      }, 0);
      return r;
    };
    var fake = {
      open: failedOpen, deleteDatabase: failedOpen,
      databases: function () { return Promise.resolve([]); },
      cmp: function (a, b) { return a < b ? -1 : a > b ? 1 : 0; }
    };
    try { Object.defineProperty(window, "indexedDB", { configurable: true, get: function () { return fake; } }); } catch (e) {}
  }
  var noCaches = opaque;
  try { void window.caches; } catch (e) { noCaches = true; }
  if (noCaches) { try { Object.defineProperty(window, "caches", { configurable: true, value: undefined }); } catch (e) {} }
}
function prepGame(html) {
  html = html.replace(/<script\b[^>]*\bsrc\s*=\s*["']?(?:https?:)?\/\/(?:www\.)?(?:googletagmanager|google-analytics)\.com[^>]*>\s*<\/script>/gi, "");
  return "<script>(" + gameShim.toString() + ")();<\/script>" + html;
}
async function playGame(g, compat) {
  const tok = ++playTok, f = $("gframe");
  playing = g; playCompat = !!compat;
  $("gurl").value = "Pablo/Games/" + g.name;
  $("gcompat").setAttribute("aria-pressed", String(playCompat));
  $("games").classList.add("playing");
  f.removeAttribute("srcdoc"); f.src = "about:blank";
  gmsg("Loading " + g.name + "…");
  try {
    const html = await getText(g.pages, 90000);
    if (tok !== playTok) return;
    f.setAttribute("sandbox", GSANDBOX + (playCompat ? " allow-same-origin" : ""));
    f.srcdoc = prepGame(html);
  } catch (e) {
    if (tok === playTok) gmsg("Couldn't load " + g.name + ". Check your connection, then press reload.");
  }
}
function stopGame() {
  playTok++; playing = null; playCompat = false;
  const f = $("gframe"); f.removeAttribute("srcdoc"); f.src = "about:blank"; f.setAttribute("sandbox", GSANDBOX);
  gmsg(""); $("gurl").value = "Pablo/Games";
  $("games").classList.remove("playing");
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
$("glib").append(...LIBS.map((l) => { const o = document.createElement("option"); o.value = l.id; o.textContent = l.name; return o; }));
$("glib").addEventListener("change", filterGames);
$("gsearch").addEventListener("input", filterGames);
$("greload").addEventListener("click", () => { if (playing) playGame(playing, playCompat); });
$("gcompat").addEventListener("click", () => {
  if (!playing) return;
  toast(playCompat ? "Compatibility mode off." : "Compatibility mode on. Use it only if a game won't start or save.");
  playGame(playing, !playCompat);
});
$("gfull").addEventListener("click", () => { const f = $("gframe"); if (f.requestFullscreen) f.requestFullscreen().catch(() => {}); });
$("gframe").addEventListener("load", () => { if ($("gframe").hasAttribute("srcdoc")) { gmsg(""); $("gframe").focus(); } });
window.__gamesLoaded = true;
