import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";

import {
  getMessaging,
  getToken,
  onMessage,
  deleteToken,
  isSupported
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging.js";

const firebaseConfig = {
  apiKey: "AIzaSyB7-WuwMnwb_05Vi6WzGOPA3i5ShyGXMCg",
  authDomain: "los-bollos-de-don-capilla.firebaseapp.com",
  projectId: "los-bollos-de-don-capilla",
  storageBucket: "los-bollos-de-don-capilla.firebasestorage.app",
  messagingSenderId: "20249387574",
  appId: "1:20249387574:web:421f12ceda6bf26eb72e97"
};

const vapidKey =
  "BJ8DNbN1SfoAZsAVzzhzOvdClDLaR6uOdBQHufN8a9a8eRUkl31PxdkaiPlspS-86jh4ULS6EDsnAciqv682W14";

const app = getApps().find(
  a => a.name === "don-capilla"
) || initializeApp(firebaseConfig, "don-capilla");

let messaging;
let registro;
let escuchando = false;

async function prepararNotificaciones() {
  if (!window.isSecureContext || !(await isSupported())) {
    throw new Error(
      "Este navegador no admite notificaciones."
    );
  }

  registro = await navigator.serviceWorker.register(
    new URL("./firebase-messaging-sw.js", import.meta.url)
  );

  await navigator.serviceWorker.ready;

  messaging = getMessaging(app);

  if (!escuchando) {
    onMessage(messaging, async (payload) => {
      const titulo =
        payload.notification?.title ||
        "Los Bollos de Don Capilla";

      const mensaje =
        payload.notification?.body ||
        "Tenemos novedades para ti.";

      await registro.showNotification(titulo, {
        body: mensaje
      });
    });

    escuchando = true;
  }
}

window.activarNotificaciones = async function () {
  try {
    if (!("Notification" in window)) {
      throw new Error(
        "Notificaciones no disponibles."
      );
    }

    const permiso = await Notification.requestPermission();

    if (permiso !== "granted") {
      alert("No se autorizó recibir notificaciones.");
      return null;
    }

    await prepararNotificaciones();

    const token = await getToken(messaging, {
      vapidKey: vapidKey,
      serviceWorkerRegistration: registro
    });

    if (!token) {
      throw new Error(
        "No se pudo registrar el dispositivo."
      );
    }

    return token;

  } catch (error) {
    console.error(error);
    alert("No fue posible activar las notificaciones.");
    return null;
  }
};

window.desactivarNotificaciones = async function () {
  try {
    await prepararNotificaciones();

    const eliminado = await deleteToken(messaging);

    return eliminado;

  } catch (error) {
    console.error(error);
    return false;
  }
};

if (
  "Notification" in window &&
  Notification.permission === "granted"
) {
  prepararNotificaciones().catch(console.error);
}
