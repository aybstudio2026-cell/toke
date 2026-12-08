// Toke Panel Service Worker — habilita instalación PWA y empaquetado APK (TWA)
// Estrategia network-first: nunca sirve datos viejos de Supabase ni de sesiones.
const CACHE_NAME = "toke-shell-v1";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll(["/icons/icon-192.png", "/icons/icon-512.png"])
      )
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Solo cachear íconos/assets estáticos como respaldo; todo lo demás va directo a red
  if (url.pathname.startsWith("/icons/") || url.pathname.startsWith("/assets/")) {
    event.respondWith(
      fetch(req).catch(() => caches.match(req))
    );
    return;
  }

  // Navegación: red primero
  if (req.mode === "navigate") {
    event.respondWith(fetch(req));
  }
});
