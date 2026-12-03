// The workshop's service worker (the site on GitHub Pages only): the page,
// its manifest and icons are kept in a cache named after the page, so the
// workshop opens and works without a network. Only these files are served
// from the cache; every other request (the AI providers, the hub, git
// remotes, a proxy, the program's own) goes to the network as it would
// without a worker. A new page installs beside the old and waits: the page
// says a new version is there, and the user's tap makes it take over.
const CACHE = "bend-workshop-__CACHE_ID__";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg", "./icon-192.png", "./icon-512.png",
  "./icon-maskable-512.png", "./apple-touch-icon.png"];

self.addEventListener("install", (e) => {
  // the page fetched again, past the HTTP cache: the one this worker names
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("bend-workshop-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("message", (e) => {
  if (e.data === "take-over") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") {
    return;
  }
  const url = new URL(req.url);
  const scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) {
    return;
  }
  const rel = "./" + url.pathname.slice(scope.pathname.length);
  // a page asked for (the address, with or without index.html, any query)
  const page = req.mode === "navigate" || rel === "./" || rel === "./index.html";
  if (!page && !SHELL.includes(rel)) {
    return;
  }
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(page ? "./index.html" : rel) || (page ? await c.match("./") : null);
    return hit || fetch(req);
  }));
});
