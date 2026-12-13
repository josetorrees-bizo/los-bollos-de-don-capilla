
// Los Bollos de Don Capilla
// Servicio de notificaciones Firebase

importScripts(
  "https://www.gstatic.com/firebasejs/10.13.2/firebase-app-compat.js"
);

importScripts(
  "https://www.gstatic.com/firebasejs/10.13.2/firebase-messaging-compat.js"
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

  // Firebase muestra automaticamente
  // los mensajes que incluyen notification.
  if (payload.notification) return;

  const datos = payload.data || {};

  return self.registration.showNotification(
    datos.title || "Los Bollos de Don Capilla",
    {
      body: datos.body || "Tenemos novedades para ti.",
      icon: "./file_00000000f4d481f9a688f410dc11485e.webp",
      badge: "./file_00000000f4d481f9a688f410dc11485e.webp",
      tag: "don-capilla-hornada",
      data: {
        url: "https://josetorrees-bizo.github.io/los-bollos-de-don-capilla/"
      }
    }
  );
});

self.addEventListener("notificationclick", (event) => {

  event.notification.close();

  event.waitUntil(
    clients.openWindow(
      "https://josetorrees-bizo.github.io/los-bollos-de-don-capilla/"
    )
  );

});
