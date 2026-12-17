
import {
  initializeApp,
  getApps
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";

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

const URL_FUNCION =
  "https://dxucbhjehiotcdkgqvlw.supabase.co/functions/v1/registrar-notificaciones";

const API_KEY =
  "sb_publishable_pGf2aCR98soFYrgY-VJFXA_dYbQ-Mqk";

const CLAVE_LOCAL =
  "doncapilla_token_notificaciones";

const ICONO = new URL(
  "./file_00000000f4d481f9a688f410dc11485e.webp",
  import.meta.url
).href;

const app = getApps().find(
  a => a.name === "don-capilla"
) || initializeApp(firebaseConfig, "don-capilla");

let messaging;
let registro;
let escuchando = false;
let ocupado = false;

async function prepararNotificaciones() {

  if (
    !window.isSecureContext ||
    !(await isSupported())
  ) {
    throw new Error(
      "Este navegador no admite notificaciones."
    );
  }

  registro = await navigator.serviceWorker.register(
    new URL(
      "./firebase-messaging-sw.js",
      import.meta.url
    )
  );

  await navigator.serviceWorker.ready;

  messaging = getMessaging(app);

  if (!escuchando) {

    onMessage(messaging, async (payload) => {

      const titulo =
        payload.notification?.title ||
        payload.data?.title ||
        "Los Bollos de Don Capilla";

      const mensaje =
        payload.notification?.body ||
        payload.data?.body ||
        "Tenemos novedades para ti.";

      try {

        await registro.showNotification(titulo, {
          body: mensaje,
          icon: ICONO,
          tag: "don-capilla-hornada"
        });

      } catch (error) {
        console.error("No se pudo mostrar el aviso.");
      }

    });

    escuchando = true;

  }

}

async function registrarDispositivo(
  token,
  accion,
  captcha
) {

  if (
    typeof captcha !== "string" ||
    !captcha.trim()
  ) {
    throw new Error(
      "Completa la verificacion de seguridad."
    );
  }

  const respuesta = await fetch(URL_FUNCION, {

    method: "POST",

    headers: {
      "Content-Type": "application/json",
      apikey: API_KEY
    },

    body: JSON.stringify({
      token,
      accion,
      captcha
    }),

    signal: AbortSignal.timeout(20000)

  });

  const datos = await respuesta.json();

  if (!respuesta.ok || datos.success !== true) {

    throw new Error(
      datos.error ||
      "No se pudo actualizar el registro."
    );

  }

  return datos;

}

window.activarNotificaciones = async function (
  captcha
) {

  if (ocupado) return null;

  ocupado = true;

  try {

    if (!("Notification" in window)) {
      throw new Error(
        "Notificaciones no disponibles."
      );
    }

    if (!captcha) {
      throw new Error(
        "Completa la verificacion de seguridad."
      );
    }

    const permiso =
      await Notification.requestPermission();

    if (permiso !== "granted") {

      throw new Error(
        "No autorizaste las notificaciones."
      );

    }

    await prepararNotificaciones();

    const token = await getToken(messaging, {

      vapidKey,

      serviceWorkerRegistration: registro

    });

    if (!token) {

      throw new Error(
        "No se pudo registrar el dispositivo."
      );

    }

    localStorage.setItem(CLAVE_LOCAL, token);

    await registrarDispositivo(
      token,
      "activar",
      captcha
    );

    return token;

  } finally {

    ocupado = false;

  }

};

window.desactivarNotificaciones = async function (
  captcha
) {

  if (ocupado) return false;

  ocupado = true;

  try {

    let token =
      localStorage.getItem(CLAVE_LOCAL);

    if (!token) {

      if (
        !("Notification" in window) ||
        Notification.permission !== "granted"
      ) {

        throw new Error(
          "No se encontro el registro del dispositivo."
        );

      }

      await prepararNotificaciones();

      token = await getToken(messaging, {

        vapidKey,

        serviceWorkerRegistration: registro

      });

    }

    if (!token) {

      throw new Error(
        "No se encontro el registro del dispositivo."
      );

    }

    await registrarDispositivo(
      token,
      "desactivar",
      captcha
    );

    localStorage.removeItem(CLAVE_LOCAL);

    try {

      await prepararNotificaciones();

      await deleteToken(messaging);

    } catch {

      console.warn(
        "Registro desactivado en el servidor. Limpieza local pendiente."
      );

    }

    return true;

  } finally {

    ocupado = false;

  }

};

if (
  "Notification" in window &&
  Notification.permission === "granted"
) {

  prepararNotificaciones().catch(() => {

    console.error(
      "No se pudo preparar el servicio de notificaciones."
    );

  });

}
// INICIO DIAGNOSTICO TEMPORAL

if (
  new URLSearchParams(window.location.search)
    .get("diagnostico") === "1"
) {

  const boton = document.createElement("button");

  boton.textContent = "PROBAR NOTIFICACION LOCAL";

  boton.style.cssText = `
    position: fixed;
    bottom: 25px;
    left: 5%;
    width: 90%;
    padding: 18px;
    background: #800000;
    color: white;
    font-size: 18px;
    font-weight: bold;
    border: 2px solid gold;
    border-radius: 12px;
    z-index: 999999;
  `;

  boton.onclick = async function () {

    try {

      if (Notification.permission !== "granted") {
        throw new Error("Permiso no concedido");
      }

      await prepararNotificaciones();

      if (!registro.active) {
        throw new Error("Service Worker no activo");
      }

      await registro.showNotification(
        "Los Bollos de Don Capilla",
        {
          body: "Prueba local 004. Don Bollito te saluda.",
          icon: new URL(
            "./icon-192(1).png",
            import.meta.url
          ).href,
          tag: "diagnostico-local-004"
        }
      );

      alert(
        "Notificacion local solicitada correctamente."
      );

    } catch (error) {

      alert(
        "ERROR DE DIAGNOSTICO: " +
        error.name + ": " + error.message
      );

    }

  };

  document.body.appendChild(boton);

}

// FIN DIAGNOSTICO TEMPORAL
