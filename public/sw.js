/* Inko's small offline worker: app shell + same-origin assets + runtime catches. */
const CACHE = "inko-shell-v4";
const CORE = ["/", "/app", "/manifest.webmanifest", "/inko-mark.svg", "/third-party-notices.txt"];

async function precache() {
  const cache = await caches.open(CACHE);
  await cache.addAll(CORE);

  // Pull the hashed Next.js chunks referenced by the cached pages so a first
  // visit can still reload offline before a second online navigation happens.
  try {
    const urls = new Set();
    for (const page of CORE) {
      const response = await cache.match(page);
      if (!response) continue;
      const html = await response.text();
      const pattern = /(?:href|src)="(\/_next\/static\/[^"]+\.(?:js|css))"/g;
      let match;
      while ((match = pattern.exec(html))) urls.add(match[1]);
    }
    await Promise.all(Array.from(urls).map((url) => cache.add(url).catch(() => undefined)));
  } catch {
    // Missing optional chunks shouldn't stop installation.
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    precache()
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          return cached || (await caches.match(url.pathname.startsWith("/app") ? "/app" : "/")) || Response.error();
        }),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((response) => {
          if (response && response.ok && (response.type === "basic" || response.type === "default")) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => Response.error());
    }),
  );
});
