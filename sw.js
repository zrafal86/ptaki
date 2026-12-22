/* Mały Przyrodnik Pomorza – service worker (działanie bez internetu).
 *
 * Powłoka (HTML, CSS, JS, ikony): najpierw sieć, a gdy jej brak albo odpowiada zbyt
 * wolno, kopia z pamięci. Dzięki temu poprawki docierają od razu, a w lesie strona i tak się otwiera.
 *
 * Zdjęcia i nagrania: najpierw pamięć. Adresy mają ?v=<skrót zawartości> (tools/build_data.py),
 * więc zmieniony plik dostaje nowy adres. Nieaktualne wpisy usuwa strona (js/app.js, pruneMedia).
 */
const SHELL_CACHE = "shell-v2";
const MEDIA_CACHE = "media-v1"; // ta sama nazwa jest w js/app.js
const SHELL = [
  "./",
  "index.html",
  "privacy.html",
  "css/style.css",
  "js/app.js",
  "js/gate.js",
  "js/data.js",
  "manifest.webmanifest",
  "assets/icons/icon-192.png",
  "assets/icons/icon-512.png",
  "assets/icons/maskable-512.png",
  "assets/icons/apple-touch-icon.png",
];
const NETWORK_TIMEOUT = 4000;

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(SHELL_CACHE);
    await c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const keep = [SHELL_CACHE, MEDIA_CACHE];
    for (const k of await caches.keys()) if (!keep.includes(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (/\/assets\/(img|audio)\//.test(url.pathname)) e.respondWith(media(req));
  else e.respondWith(shell(req, e));
});

async function shell(req, e) {
  const c = await caches.open(SHELL_CACHE);
  const net = fetch(req);
  e.waitUntil(net.then((res) => res.ok && res.type === "basic" && c.put(req, res.clone())).catch(() => {}));
  const fallback = async () =>
    (await c.match(req, { ignoreSearch: true })) ||
    (req.mode === "navigate" ? await c.match("index.html") : undefined);
  try {
    return await Promise.race([
      net,
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), NETWORK_TIMEOUT)),
    ]);
  } catch (err) {
    // Za wolno albo brak sieci: kopia z pamięci, a jeśli jej nie ma, czekamy dalej na sieć.
    return (await fallback()) || net;
  }
}

async function media(req) {
  const c = await caches.open(MEDIA_CACHE);
  let res = await c.match(req.url);
  if (!res) {
    // Zawsze cały plik (bez nagłówka Range), żeby w pamięci leżała pełna kopia.
    res = await fetch(req.url);
    if (res.status === 200) await c.put(req.url, res.clone());
  }
  const range = req.headers.get("range");
  return range && res.status === 200 ? partial(res, range) : res;
}

// Safari odtwarza dźwięk tylko z odpowiedzi 206 na żądania z nagłówkiem Range.
async function partial(res, range) {
  const buf = await res.arrayBuffer();
  const size = buf.byteLength;
  const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  let start = 0, end = size - 1;
  if (m && m[1]) { start = +m[1]; if (m[2]) end = Math.min(+m[2], size - 1); }
  else if (m && m[2]) start = Math.max(0, size - +m[2]);
  if (!m || start >= size || start > end) {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  }
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": res.headers.get("Content-Type") || "application/octet-stream",
      "Content-Range": `bytes ${start}-${end}/${size}`,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
    },
  });
}
