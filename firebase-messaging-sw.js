
// Los Bollos de Don Capilla
// Servicio de notificaciones Firebase

const PAGINA =
  "https://josetorrees-bizo.github.io/los-bollos-de-don-capilla/";

const ICONO =
  PAGINA + "file_00000000f4d481f9a688f410dc11485e.webp";

self.addEventListener("notificationclick", (event) => {

  event.notification.close();

  event.waitUntil((async () => {

    const ventanas = await self.clients.matchAll({
      type: "window",
      includeUncontrolled: true
    });

    for (const ventana of ventanas) {
      if (ventana.url.startsWith(PAGINA)) {
        return ventana.focus();
      }
    }

    return self.clients.openWindow(PAGINA);

  })());

});

importScripts(
  "https://www.gstatic.com/firebasejs/11.10.0/firebase-app-compat.js"
);

importScripts(
  "https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging-compat.js"
);

firebase.initializeApp({
  apiKey: "AIzaSyB7-WuwMnwb_05Vi6WzGOPA3i5ShyGXMCg",
  authDomain: "los-bollos-de-don-capilla.firebaseapp.com",
  projectId: "los-bollos-de-don-capilla",
  storageBucket: "los-bollos-de-don-capilla.firebasestorage.app",
  messagingSenderId: "20249387574",
  appId: "1:20249387574:web:421f12ceda6bf26eb72e97"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {

  if (payload.notification) return;

  const datos = payload.data || {};

  return self.registration.showNotification(
    datos.title || "Los Bollos de Don Capilla",
    {
      body: datos.body ||
        "Tenemos bollos recien horneados. Haz tu pedido.",
      icon: ICONO,
      badge: ICONO,
      tag: "don-capilla-hornada",
      data: {
        url: PAGINA
      }
    }
  );

});
