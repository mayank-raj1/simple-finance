const DEFAULT_NOTIFICATION_ICON = "/icon-192x192.png";
const DEFAULT_NOTIFICATION_URL = "/";

function parsePushPayload(event) {
  if (!event.data) {
    return {
      title: "Simple Finance",
      body: "You have a new update.",
      url: DEFAULT_NOTIFICATION_URL,
    };
  }

  try {
    return event.data.json();
  } catch {
    return {
      title: "Simple Finance",
      body: event.data.text(),
      url: DEFAULT_NOTIFICATION_URL,
    };
  }
}

self.addEventListener("push", (event) => {
  const payload = parsePushPayload(event);
  const title = payload.title || "Simple Finance";
  const options = {
    body: payload.body || "",
    icon: payload.icon || DEFAULT_NOTIFICATION_ICON,
    badge: payload.badge || DEFAULT_NOTIFICATION_ICON,
    tag: payload.tag,
    data: {
      ...(payload.data || {}),
      type: payload.type,
      url: payload.url || DEFAULT_NOTIFICATION_URL,
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const rawUrl = event.notification.data?.url || DEFAULT_NOTIFICATION_URL;
  const targetUrl = new URL(rawUrl, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({
        type: "window",
        includeUncontrolled: true,
      })
      .then((clientList) => {
        const matchingClient = clientList.find((client) => client.url === targetUrl);
        if (matchingClient) {
          return matchingClient.focus();
        }

        return self.clients.openWindow(targetUrl);
      })
  );
});
