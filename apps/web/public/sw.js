const CACHE_VERSION = "krikbuzz-v1";
const SHELL_ASSETS = ["/", "/matches", "/manifest.webmanifest", "/favicon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Never cache private, auth, push, admin, or authenticated API responses.
  if (
    req.headers.has("authorization") ||
    url.pathname.startsWith("/api/auth") ||
    url.pathname.startsWith("/api/admin") ||
    url.pathname.startsWith("/api/push") ||
    url.pathname.includes("/predictions/me")
  ) {
    return;
  }

  // Network-first for public match pages and scorecards, falling back to cache offline.
  if (
    url.origin === self.location.origin ||
    url.pathname.endsWith("/scorecard") ||
    url.pathname.startsWith("/matches/")
  ) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then((cached) => cached || caches.match("/") || Response.error()),
        ),
    );
  }
});

// Web Push wicket notification handler (Bonus 1).
self.addEventListener("push", (event) => {
  let payload = { title: "Krikbuzz Live", body: "Wicket fallen!", url: "/matches/demo" };
  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = {
        title: parsed.title || payload.title,
        body: parsed.body || payload.body,
        url: parsed.url || payload.url,
      };
    }
  } catch {
    // Use fallback notification payload.
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      data: { url: payload.url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/matches/demo";
  event.waitUntil(self.clients.openWindow(targetUrl));
});
