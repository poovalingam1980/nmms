<<<<<<< Updated upstream
// NMMS Sivagangai PWA Service Worker — v1.62
const CACHE_NAME = "nmms-ceosvg-v1.62";
=======
// NMMS Sivagangai PWA Service Worker — v1.63
const CACHE_NAME = "nmms-ceosvg-v1.63";
>>>>>>> Stashed changes
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest?v=1.26",
<<<<<<< Updated upstream
  "./data/nmms-pyq-sat.js?v=1.62",
  "./data/nmms-mat-topics.js?v=1.62",
  "./data/nmms-sat-chapters.js?v=1.62",
  "./data/nmms-sat-advanced.js?v=1.62",
  "./data/nmms-omr-engine.js?v=1.62",
=======
  "./data/nmms-pyq-sat.js?v=1.63",
  "./data/nmms-mat-topics.js?v=1.63",
  "./data/nmms-sat-chapters.js?v=1.63",
  "./data/nmms-sat-advanced.js?v=1.63",
  "./data/nmms-omr-engine.js?v=1.63",
>>>>>>> Stashed changes
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/favicon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Never intercept Cloudflare Worker / D1 / Auth API calls
  if (url.pathname.startsWith("/__") || url.pathname.startsWith("/api/") || url.hostname.endsWith(".workers.dev")) return;

  // Same-origin versioned data bundles, icons & diagram WebPs: cache-first (0ms instant load!)
  if (
    url.origin === self.location.origin &&
    (
      url.pathname.startsWith("/icons/") ||
      url.pathname.startsWith("/data/")
    )
  ) {
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone));
        }
        return res;
      }))
    );
    return;
  }

  // Same-origin HTML / manifest: network-first with offline cache fallback
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(new Request(req, { cache: "no-cache" })).then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone));
        }
        return res;
      }).catch(() => caches.match(req).then((c) => c || caches.match("./index.html")))
    );
  }
});
