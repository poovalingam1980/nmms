// NMMS Sivagangai PWA Service Worker — v1.24
const CACHE_NAME = "nmms-ceosvg-v1.24";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest?v=1.20",
  "./data/nmms-pyq-sat.js?v=1.20",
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
  if (url.pathname.startsWith("/__") || url.hostname.endsWith(".workers.dev")) return;

  // Same-origin icons: cache-first
  if (url.origin === self.location.origin && (url.pathname.startsWith("/icons/") || url.pathname.startsWith("/data/pyq2026/") || url.pathname.startsWith("/data/pyq2024mat/") || url.pathname.startsWith("/data/pyq2025mat/") || url.pathname.startsWith("/data/mat_topics/"))) {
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

  // Same-origin HTML / JS / manifest: network-first with offline cache fallback
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone));
        }
        return res;
      }).catch(() => caches.match(req).then((c) => c || caches.match("./index.html")))
    );
  }
});
