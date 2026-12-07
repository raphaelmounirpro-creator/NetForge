/* global self, caches */
// eslint-disable-next-line no-unused-vars -- Appelé dans le fichier émis par le build.
function installOfflineShell(version, assets) {
  const prefix = "netforge-public-shell-";
  const cacheName = prefix + version;
  const files = new Set(assets);
  const offlineRoutes = new Set(["/", "/laboratoire", "/projets", "/parcours", "/parcours/atelier"]);

  self.addEventListener("install", (event) => {
    // Liste produite au build. Les requêtes se limitent aux fichiers publics et excluent les cookies.
    event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(
      assets.map((path) => new Request(path, {
        cache: path.startsWith("/assets/") ? "default" : "reload",
        credentials: "omit",
      })),
    )));
  });

  self.addEventListener("activate", (event) => {
    event.waitUntil((async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name.startsWith(prefix) && name !== cacheName).map((name) => caches.delete(name)));
      await self.clients.claim();
    })());
  });

  self.addEventListener("fetch", (event) => {
    const { request } = event;
    const url = new URL(request.url);
    if (request.method !== "GET" || url.origin !== self.location.origin || url.search || url.pathname.startsWith("/api/") || url.pathname === "/api") return;

    const publicPage = offlineRoutes.has(url.pathname) || /^\/parcours\/cours\/[a-z0-9-]+$/.test(url.pathname);
    if (request.mode === "navigate" && publicPage) {
      event.respondWith(fetch(request).catch(async () => {
        const cache = await caches.open(cacheName);
        return (await cache.match("/index.html")) ?? Response.error();
      }));
    } else if (files.has(url.pathname) && url.pathname !== "/index.html") {
      event.respondWith(caches.open(cacheName).then(async (cache) => (await cache.match(url.pathname)) ?? fetch(request)));
    }
  });
}
