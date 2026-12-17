self.addEventListener("push", (event) => {
  event.waitUntil(
    self.registration.showNotification("HomeFitness", {
      body: "Сегодня день тренировки. Выделим время для себя?",
      tag: "homefitness-training",
      icon: new URL("icon.svg", self.registration.scope).href,
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const url = self.registration.scope + "#today";
      const windows = await self.clients.matchAll({ type: "window" });
      const app = windows.find((client) =>
        client.url.startsWith(self.registration.scope),
      );
      if (app) {
        await app.focus();
        app.postMessage("homefitness-today");
      } else await self.clients.openWindow(url);
    })(),
  );
});
