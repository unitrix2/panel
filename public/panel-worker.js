// Retire only the previous editor shell. Leave drafts, photos and project history alone.
self.addEventListener("install", (e) => e.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      const prefix = "rail-panel:" + self.registration.scope + ":";
      await Promise.all(
        (await caches.keys())
          .filter((k) => k.startsWith(prefix))
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
      await self.registration.unregister();
    })(),
  ),
);
