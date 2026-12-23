self.addEventListener("push", (event) => {
  event.waitUntil(
    notificationText()
      .catch(() => null)
      .then((text) =>
        self.registration.showNotification("HomeFitness", {
          body: text || "Сегодня день тренировки. Выделим время для себя?",
          tag: "homefitness-training",
          icon: new URL("icon.svg", self.registration.scope).href,
        }),
      ),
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

// Claim a message atomically so a second push cannot repeat the same milestone.
function notificationText() {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("HomeFitness");
    open.onupgradeneeded = () => open.transaction.abort();
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains("plans")) {
        db.close();
        resolve(null);
        return;
      }
      const tx = db.transaction("plans", "readwrite");
      const store = tx.objectStore("plans");
      const request = store.get("push-motivation");
      let text = null;
      request.onsuccess = () => {
        const state = request.result;
        if (!state) return;
        const today = new Date().toLocaleDateString("sv-SE");
        if (
          state.returning &&
          state.activity &&
          state.returnedFor !== state.activity &&
          Date.parse(today) - Date.parse(state.activity) >= 2 * 86400000
        ) {
          text = "Я соскучился 💚 Начнём с пары минут?";
          state.returnedFor = state.activity;
        } else if (state.lastMessage !== today) {
          for (const key of ["weekly", "level"]) {
            const note = state.notes?.[key];
            if (!note || note.until < today || state[key] === note.id) continue;
            text = note.text;
            state[key] = note.id;
            break;
          }
        }
        if (text) {
          state.lastMessage = today;
          store.put(state, "push-motivation");
        }
      };
      tx.oncomplete = () => {
        db.close();
        resolve(text);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}
