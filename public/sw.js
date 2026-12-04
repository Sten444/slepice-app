// SERVICE WORKER: pomocník, který běží v telefonu „na pozadí“.
// Ukládá si kopii appky, takže se otevře i bez signálu (třeba u kurníku).
// Strategie „nejdřív síť“: když je internet, vezme vždy nejnovější verzi.
// Navíc přijímá upozornění (push), i když je appka zavřená.
const CACHE = "slepice-v1";

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request)) // bez internetu: uložená kopie
  );
});

// Přišla zpráva ze serveru: ukážeme ji jako upozornění
self.addEventListener("push", (event) => {
  let msg = {};
  try { msg = event.data ? event.data.json() : {}; } catch { msg = { body: event.data?.text() }; }
  event.waitUntil(self.registration.showNotification(msg.title || "Slepičí počítadlo", {
    body: msg.body || "",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    tag: msg.tag || "kurnik",
    renotify: true,
    vibrate: [120, 60, 120],
  }));
});

// Ťuknutí na upozornění: otevře appku (nebo přepne na už otevřenou)
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (wins.length) return wins[0].focus();
    return self.clients.openWindow("/");
  })());
});
