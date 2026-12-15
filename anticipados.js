
// Los Bollos de Don Capilla
// Modulo de pedidos anticipados
// Version 1.0

const URL_ANTICIPADOS =
"https://dxucbhjehiotcdkgqvlw.supabase.co";

const KEY_ANTICIPADOS =
"sb_publishable_pGf2aCR98soFYrgY-VJFXA_dYbQ-Mqk";

const IMAGENES_ANTICIPADOS = {
  1: "hawaiano.jpg",
  2: "choriqueso.jpg",
  3: "zarzamora.jpg",
  4: "jalapeno.jpg"
};

let hornadasDisponibles = [];

export function formatoFecha(fecha) {

  const partes = String(fecha).split("-");

  if (partes.length !== 3) {
    return String(fecha);
  }

  const valor = new Date(Date.UTC(
    Number(partes[0]),
    Number(partes[1]) - 1,
    Number(partes[2]),
    12
  ));

  return new Intl.DateTimeFormat("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC"
  }).format(valor);

}

export function formatoCierre(fecha) {

  return new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "America/Mexico_City"
  }).format(new Date(fecha));

}

export async function consultarHornadas() {

  hornadasDisponibles = [];

  const respuesta = await fetch(
    URL_ANTICIPADOS +
    "/rest/v1/rpc/consultar_hornadas_disponibles",
    {
      method: "POST",
      headers: {
        apikey: KEY_ANTICIPADOS,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({}),
      cache: "no-store",
      signal: AbortSignal.timeout(15000)
    }
  );

  if (!respuesta.ok) {
    throw new Error(
      "No pudimos consultar las proximas hornadas."
    );
  }

  const datos = await respuesta.json();

  if (!Array.isArray(datos)) {
    throw new Error(
      "Respuesta de hornadas no valida."
    );
  }

  const agrupadas = new Map();

  for (const fila of datos) {

    const disponibles = Number(fila.disponibles);
    const precio = Number(fila.precio);
    const cierre = Date.parse(fila.cierre_pedidos);

    if (
      !fila.hornada_id ||
      !fila.fecha_entrega ||
      !Number.isFinite(cierre) ||
      cierre <= Date.now() ||
      !Number.isInteger(disponibles) ||
      disponibles <= 0 ||
      !Number.isFinite(precio) ||
      precio <= 0
    ) {
      continue;
    }

    if (!agrupadas.has(fila.hornada_id)) {

      agrupadas.set(fila.hornada_id, {
        id: fila.hornada_id,
        fecha_entrega: fila.fecha_entrega,
        cierre_pedidos: fila.cierre_pedidos,
        productos: []
      });

    }

    const hornada = agrupadas.get(
      fila.hornada_id
    );

    hornada.productos.push({

      id: fila.producto_id,
      nombre: String(fila.nombre),
      precio: precio,
      existencias: disponibles,
      imagen:
        IMAGENES_ANTICIPADOS[fila.producto_id] || "",
      cantidad: 0

    });

  }

  hornadasDisponibles =
    Array.from(agrupadas.values()).sort(
      (a, b) =>
        a.fecha_entrega.localeCompare(
          b.fecha_entrega
        )
    );

  return structuredClone(hornadasDisponibles);

}

export function obtenerHornadas() {

  return structuredClone(
    hornadasDisponibles.filter(
      h => Date.parse(h.cierre_pedidos) > Date.now()
    )
  );

}

export function seleccionarHornada(id) {

  const hornada = hornadasDisponibles.find(
    h => h.id === id
  );

  if (!hornada) {
    throw new Error(
      "La hornada ya no esta disponible."
    );
  }

  if (
    Date.parse(hornada.cierre_pedidos) <= Date.now()
  ) {
    throw new Error(
      "El plazo para apartar bollos ha terminado."
    );
  }

  return structuredClone(hornada);

}

export function datosPedidoAnticipado(id) {

  const hornada = seleccionarHornada(id);

  return {
    modalidad: "anticipado",
    hornada_id: hornada.id,
    fecha_entrega: hornada.fecha_entrega
  };

}

export function limpiarHornadas() {

  hornadasDisponibles = [];

}
