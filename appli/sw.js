/* Construit par tools/construire-cloudflare.mjs : VERSION et COQUE sont remplies à la construction.
   Code et données : réseau d'abord, cache en secours (les mises à jour arrivent tout de suite, l'appli s'ouvre sans réseau).
   Images et police : cache d'abord. Vidéos et API : jamais interceptées. */
const CACHE = "octogone-VERSION", COQUE = [];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(COQUE)).then(() => self.skipWaiting())));
/* Les pages encore ouvertes sur l'ancienne appli (caches octogone-v...) se rechargent seules sur la nouvelle.
   On n'attend pas ce rechargement : il ne peut commencer qu'une fois l'activation finie. */
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  const k = await caches.keys(), ancienne = k.some((x) => /^octogone-v\d/.test(x));
  await Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x))); await self.clients.claim();
  if (ancienne) for (const c of await self.clients.matchAll({ type: "window" })) if (!new URL(c.url).pathname.startsWith("/jeux")) c.navigate(c.url).catch(() => 0);
})()));
const ranger = (r, rep) => { if (rep.ok && rep.status === 200 && !rep.redirected) { const c = rep.clone(); caches.open(CACHE).then((k) => k.put(r, c)); } return rep; };
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url); if (r.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/") || u.pathname.endsWith(".mp4")) return;
  if (/\.(webp|png|woff2)$/.test(u.pathname)) return e.respondWith(caches.match(r).then((c) => c || fetch(r).then((x) => ranger(r, x))));
  const net = fetch(r).then((x) => ranger(r, x)), secours = () => caches.match(r, { ignoreSearch: r.mode === "navigate" });
  e.respondWith(new Promise((ok, non) => { const m = setTimeout(() => secours().then((c) => c && ok(c)), 3500); net.then((x) => { clearTimeout(m); ok(x); }, (err) => { clearTimeout(m); secours().then((c) => c ? ok(c) : non(err)); }); }));
});
self.addEventListener("push", (e) => { let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = {}; } e.waitUntil(self.registration.showNotification(d.title || "OCTOGONE", { body: d.body || "", icon: "/icon-192.png", badge: "/icon-192.png", data: { url: d.url || "/" } })); });
self.addEventListener("notificationclick", (e) => { e.notification.close(); let u = new URL((e.notification.data && e.notification.data.url) || "/", location.origin); if (u.origin !== location.origin) u = new URL("/", location.origin); e.waitUntil(clients.matchAll({ type: "window" }).then((L) => { for (const c of L) if ("focus" in c) return c.focus().then((w) => w && u.hash && "navigate" in w ? w.navigate(u.href).catch(() => 0) : 0); return clients.openWindow ? clients.openWindow(u.href) : 0; })); });
