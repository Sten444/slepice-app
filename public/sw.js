// SERVICE WORKER: pomocník, který běží v telefonu „na pozadí“.
// Ukládá si kopii appky, takže se otevře i bez signálu (třeba u kurníku).
// Strategie „nejdřív síť“: když je internet, vezme vždy nejnovější verzi.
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
