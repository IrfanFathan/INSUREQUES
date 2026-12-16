const CACHE_NAME = "insureques-v1";
const APP_SHELL = [
  "/",
  "/practice",
  "/exam",
  "/wrong-bank",
  "/progress",
  "/search",
  "/glossary",
  "/source-issues",
  "/login",
  "/signup",
  "/manifest.json",
  "/brand/login-hero.webp",
  "/brand/login-hero-400.webp",
  "/brand/login-pattern.webp",
  "/brand/login-pattern-400.webp",
  "/brand/welcome-empty.webp",
  "/brand/welcome-empty-400.webp",
  "/brand/success-badge.webp",
  "/brand/success-badge-400.webp",
  "/api/questions",
  "/api/glossary",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") {
    return;
  }

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  // Never cache admin, auth, or user-scoped mutation/data routes
  if (
    url.pathname.startsWith("/api/admin") ||
    url.pathname.startsWith("/api/auth") ||
    url.pathname === "/api/answer" ||
    url.pathname.startsWith("/api/attempt") ||
    url.pathname.startsWith("/api/progress") ||
    url.pathname.startsWith("/api/bookmarks") ||
    url.pathname.startsWith("/api/exams") ||
    url.pathname.startsWith("/api/reports") ||
    url.pathname.startsWith("/api/settings") ||
    url.pathname.startsWith("/api/wrong-bank")
  ) {
    return;
  }

  // Cache-first for source page images, brand images, and Next static chunks
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/api/page-image") ||
    url.pathname.startsWith("/brand/")
  ) {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((res) => {
            if (res.ok) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, clone));
            }
            return res;
          })
      )
    );
    return;
  }

  // Network-first with cache fallback for pages & read-only APIs
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone));
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});

