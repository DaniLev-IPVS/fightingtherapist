/* Shows new-lead notifications for the admin. Covers /admin only and caches nothing. */
self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(
    self.registration.showNotification(data.title || "New lead", {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      tag: data.tag,
      data: { url: data.url || "/admin/leads" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data.url, self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then(async (open) => {
      for (const client of open) {
        try {
          await client.focus();
          return await client.navigate(url);
        } catch {
          /* that window can't be used: try the next one, or open a new one */
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
