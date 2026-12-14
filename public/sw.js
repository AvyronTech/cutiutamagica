const STATIC_CACHE = "cutiuta-admin-static-v3";
const OFFLINE_PAGES = ["/offline.html", "/offline-en.html"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(OFFLINE_PAGES))
      .catch(() => undefined),
  );
  self.skipWaiting();
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== STATIC_CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  // Documents remain network-only, including accounts/admin/checkout. The only
  // cached HTML is the public, fixed offline screen, never a user's response.
  if (
    request.method === "GET" &&
    request.mode === "navigate" &&
    url.origin === self.location.origin
  ) {
    event.respondWith(
      fetch(request).catch(async () => {
        const path = /^\/en(?:\/|$)/.test(url.pathname) ? OFFLINE_PAGES[1] : OFFLINE_PAGES[0];
        const fallback = await caches.match(path);
        return new Response(
          fallback
            ? await fallback.text()
            : "Cutiuța Magică — conexiune indisponibilă. Reîncearcă după reconectare.",
          {
            status: 503,
            headers: {
              "content-type": fallback ? "text/html; charset=utf-8" : "text/plain; charset=utf-8",
              "cache-control": "private, no-store",
              "x-robots-tag": "noindex, nofollow",
            },
          },
        );
      }),
    );
    return;
  }
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/admin") ||
    ["/auth", "/cont", "/comanda", "/cos", "/en/cart", "/personalizeaza"].includes(url.pathname) ||
    url.pathname.startsWith("/dar/") ||
    url.pathname.startsWith("/magic-id/") ||
    url.pathname.startsWith("/_serverFn")
  )
    return;

  const isStatic =
    url.pathname.startsWith("/assets/") ||
    url.pathname === "/icon-192.png" ||
    url.pathname === "/icon-512.png" ||
    url.pathname === "/manifest.webmanifest";
  if (!isStatic) return;

  event.respondWith(
    caches.open(STATIC_CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      const fresh = fetch(request).then(async (response) => {
        if (response.ok && !/private|no-store/i.test(response.headers.get("cache-control") || "")) {
          try {
            await cache.put(request, response.clone());
          } catch {
            /* Cache quota must not break navigation. */
          }
        }
        return response;
      });
      if (cached) event.waitUntil(fresh.catch(() => undefined));
      return cached || fresh;
    }),
  );
});
