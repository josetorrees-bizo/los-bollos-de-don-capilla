
"use strict";

const Hornadas = (() => {

  let contexto = null;
  let ocupado = false;
  let revision = 0;

  const pendientes = new Map();
  const zona = "America/Mexico_City";

  function nodo(tipo, texto, clase) {
    const elemento = document.createElement(tipo);

    if (texto !== undefined) {
      elemento.textContent = texto;
    }

    if (clase) {
      elemento.className = clase;
    }

    return elemento;
  }

  function autorizado() {
    return contexto && contexto.autorizado();
  }

  function aviso(texto) {
    if (autorizado()) {
      contexto.mensaje(texto);
    }
  }

  function fechaLocal() {
    const partes = new Intl.DateTimeFormat(
      "en-CA", {
        timeZone: zona,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }
    ).formatToParts(new Date());

    const valor = tipo =>
      partes.find(p => p.type === tipo).value;

    return valor("year") + "-" +
      valor("month") + "-" +
      valor("day");
  }

  function fechaTexto(fecha) {
    return new Date(
      fecha + "T12:00:00-06:00"
    ).toLocaleDateString("es-MX", {
      timeZone: zona,
      dateStyle: "long"
    });
  }

  function horaTexto(fecha) {
    return new Date(fecha).toLocaleString(
      "es-MX", {
        timeZone: zona,
        dateStyle: "medium",
        timeStyle: "short"
      }
    );
  }

  function cierreVencido(hornada) {
    return new Date(hornada.cierre)
      .getTime() <= Date.now();
  }

  function borradorVencido(hornada) {
    return hornada.fecha <= fechaLocal() ||
      cierreVencido(hornada);
  }

  function fechaPermitida(hornada) {
    return hornada.fecha <= fechaLocal() &&
      cierreVencido(hornada);
  }

  async function rpc(nombre, argumentos = {}) {

    if (!autorizado()) {
      throw new Error("Acceso no autorizado");
    }

    const { data, error } =
      await contexto.db.rpc(nombre, argumentos);

    if (error) throw error;

    return data;
  }

  function boton(texto, accion, clase) {

    const b = nodo("button", texto, clase);

    b.type = "button";
    b.onclick = () => ejecutar(accion);

    return b;
  }

  async function ejecutar(accion) {

    if (!autorizado() || ocupado) return;

    ocupado = true;

    const turno = revision;

    const botones = Array.from(
      contexto.contenedor.querySelectorAll("button")
    );

    const estados = botones.map(b => b.disabled);

    botones.forEach(b => b.disabled = true);

    try {

      await accion();

    } catch (error) {

      if (turno === revision) {
        aviso("Error: " + error.message);
      }

    } finally {

      if (turno === revision) {

        ocupado = false;

        botones.forEach((b, i) => {
          b.disabled = estados[i];
        });

      }

    }

  }

  function campo(tipo, etiqueta, valor = "") {

    const grupo = nodo("div");
    const label = nodo("label", etiqueta);
    const input = nodo("input");

    input.type = tipo;
    input.value = valor;
    input.required = true;

    label.appendChild(input);
    grupo.appendChild(label);

    return { grupo, input };
  }

  function formularioNueva() {

    const tarjeta = nodo(
      "article", undefined, "tarjeta"
    );

    tarjeta.appendChild(
      nodo("h2", "Programar nueva hornada")
    );

    tarjeta.appendChild(
      nodo("p",
        "Selecciona la fecha de entrega y el cierre de pedidos."
      )
    );

    const entrega = campo(
      "date", "Fecha de entrega"
    );

    const cierre = campo(
      "date", "Fecha de cierre", fechaLocal()
    );

    const hora = campo(
      "time", "Hora límite", "21:00"
    );

    entrega.input.min = fechaLocal();
    cierre.input.min = fechaLocal();

    tarjeta.append(
      entrega.grupo,
      cierre.grupo,
      hora.grupo
    );

    tarjeta.appendChild(
      nodo("p", "Horario del centro de México.")
    );

    tarjeta.appendChild(
      boton("Crear hornada en borrador", async () => {

        if (!entrega.input.value ||
            !cierre.input.value ||
            !hora.input.value) {

          throw new Error(
            "Completa todas las fechas y horarios"
          );

        }

        if (entrega.input.value <= fechaLocal()) {

          throw new Error(
            "La entrega debe ser en una fecha futura"
          );

        }

        if (cierre.input.value >= entrega.input.value) {

          throw new Error(
            "El cierre debe ser anterior al día de entrega"
          );

        }

        const limite =
          cierre.input.value + "T" +
          hora.input.value + ":00-06:00";

        if (new Date(limite).getTime() <= Date.now()) {

          throw new Error(
            "El cierre debe ser posterior a la hora actual"
          );

        }

        await rpc("crear_hornada", {
          p_fecha_entrega: entrega.input.value,
          p_cierre_pedidos: limite
        });

        await cargar();

        aviso("Hornada creada correctamente.");

      })
    );

    return tarjeta;
  }

  function agrupar(datos) {

    const grupos = new Map();

    for (const fila of datos || []) {

      if (!grupos.has(fila.hornada_id)) {

        grupos.set(fila.hornada_id, {
          id: fila.hornada_id,
          fecha: fila.fecha_entrega,
          cierre: fila.cierre_pedidos,
          estado: fila.estado,
          productos: []
        });

      }

      if (fila.producto_id !== null) {

        grupos.get(fila.hornada_id)
          .productos.push(fila);

      }

    }

    return Array.from(grupos.values());
  }

  function numeroValido(valor) {

    return Number.isSafeInteger(valor) &&
      valor >= 0 &&
      valor <= 2147483647;

  }

  function configurarProducto(hornada, producto) {

    const existente = hornada.productos.find(
      p => p.producto_id === producto.id
    );

    const caja = nodo(
      "div", undefined, "tarjeta"
    );

    caja.appendChild(
      nodo("h3", producto.nombre)
    );

    const cantidad = campo(
      "number",
      "Capacidad programada",
      existente?.capacidad ?? 0
    );

    cantidad.input.min = "0";
    cantidad.input.step = "1";

    caja.appendChild(cantidad.grupo);

    caja.appendChild(
      boton("Guardar cantidad", async () => {

        if (borradorVencido(hornada)) {

          throw new Error("La hornada ha vencido");

        }

        const valor = cantidad.input.valueAsNumber;

        if (!numeroValido(valor)) {

          throw new Error("Cantidad inválida");

        }

        await rpc("configurar_hornada_producto", {
          p_hornada_id: hornada.id,
          p_producto_id: producto.id,
          p_capacidad: valor
        });

        await cargar();

        aviso("Cantidad guardada correctamente.");

      })
    );

    return caja;
  }

  function claveTransferencia(hornada, producto) {

    return "don-capilla-transferencia:" +
      hornada.id + ":" + producto.producto_id;

  }

  function leerPendiente(clave) {

    if (pendientes.has(clave)) {

      return pendientes.get(clave);

    }

    try {

      const valor = JSON.parse(
        localStorage.getItem(clave) || "null"
      );

      if (valor &&
          typeof valor.id === "string" &&
          numeroValido(valor.cantidad) &&
          valor.cantidad > 0) {

        pendientes.set(clave, valor);

        return valor;

      }

    } catch {}

    return null;
  }

  function guardarPendiente(clave, valor) {

    localStorage.setItem(
      clave, JSON.stringify(valor)
    );

    pendientes.set(clave, valor);

  }

  function borrarPendiente(clave) {

    localStorage.removeItem(clave);

    pendientes.delete(clave);

  }

  function mostrarProducto(hornada, producto) {

    const caja = nodo(
      "div", undefined, "tarjeta"
    );

    caja.append(
      nodo("h3", producto.nombre),
      nodo("p",
        "Capacidad: " + producto.capacidad
      ),
      nodo("p",
        "Apartados: " + producto.apartados
      ),
      nodo("p",
        "Disponibles: " + producto.disponibles
      ),
      nodo("p",
        "Transferidos: " + producto.transferidos
      )
    );

    const clave = claveTransferencia(
      hornada, producto
    );

    const pendiente = leerPendiente(clave);

    const puedeTransferir =
      hornada.estado === "cerrada" &&
      fechaPermitida(hornada);

    if (
      pendiente ||
      (puedeTransferir && producto.disponibles > 0)
    ) {

      const cantidad = campo(
        "number",
        "Sobrantes para venta inmediata",
        pendiente?.cantidad ?? 1
      );

      cantidad.input.min = "1";
      cantidad.input.step = "1";

      cantidad.input.max = String(
        Math.max(
          producto.disponibles,
          pendiente?.cantidad ?? 0
        )
      );

      cantidad.input.disabled = Boolean(pendiente);

      caja.appendChild(cantidad.grupo);

      if (pendiente) {

        caja.appendChild(
          nodo("p",
            "Existe una transferencia pendiente de verificar. Reintenta la misma solicitud."
          )
        );

      }

      caja.appendChild(
        boton(
          pendiente
            ? "Reintentar transferencia"
            : "Transferir a venta inmediata",

          async () => {

            let solicitud = leerPendiente(clave);

            if (!solicitud &&
                (hornada.estado !== "cerrada" ||
                 !fechaPermitida(hornada))) {

              throw new Error(
                "Todavía no puedes transferir sobrantes"
              );

            }

            const valor = solicitud
              ? solicitud.cantidad
              : cantidad.input.valueAsNumber;

            if (!numeroValido(valor) || valor < 1) {

              throw new Error("Cantidad inválida");

            }

            if (!solicitud &&
                valor > producto.disponibles) {

              throw new Error(
                "Sobrantes insuficientes"
              );

            }

            const pregunta = solicitud
              ? "¿Reintentar la misma transferencia de " +
                valor + " bollos?"
              : "¿Confirmas que tienes físicamente " +
                valor + " bollos sobrantes para venta inmediata?";

            if (!window.confirm(pregunta)) return;

            if (!solicitud) {

              solicitud = {
                id: crypto.randomUUID(),
                cantidad: valor
              };

              guardarPendiente(clave, solicitud);

            }

            cantidad.input.disabled = true;

            try {

              await rpc("transferir_sobrantes", {
                p_hornada_id: hornada.id,
                p_producto_id: producto.producto_id,
                p_cantidad: solicitud.cantidad,
                p_solicitud_id: solicitud.id
              });

            } catch (error) {

              throw new Error(
                error.message +
                ". Actualiza las hornadas y reintenta la misma solicitud."
              );

            }

            borrarPendiente(clave);

            await cargar();

            aviso(
              "Transferencia realizada correctamente."
            );

          },
          "confirmar"
        )
      );

    }

    return caja;
  }

  function tarjetaHornada(hornada, catalogo) {

    const tarjeta = nodo(
      "article", undefined, "tarjeta"
    );

    tarjeta.append(
      nodo("h2", fechaTexto(hornada.fecha)),
      nodo(
        "p",
        "Estado: " + hornada.estado,
        "estado"
      ),
      nodo(
        "p",
        "Cierre: " + horaTexto(hornada.cierre)
      )
    );

    if (hornada.estado === "borrador") {

      if (borradorVencido(hornada)) {

        tarjeta.appendChild(
          nodo("p",
            "Hornada vencida. Ya no puede abrirse ni modificarse.",
            "estado"
          )
        );

        for (const producto of hornada.productos) {

          tarjeta.appendChild(
            nodo("p",
              producto.nombre +
              " — Capacidad programada: " +
              producto.capacidad
            )
          );

        }

        return tarjeta;

      }

      for (const producto of catalogo) {

        if (producto.activo) {

          tarjeta.appendChild(
            configurarProducto(hornada, producto)
          );

        }

      }

      tarjeta.appendChild(
        boton("Abrir pedidos anticipados", async () => {

          if (borradorVencido(hornada)) {

            throw new Error("La hornada ha vencido");

          }

          if (!window.confirm(
            "¿Publicar esta hornada para recibir pedidos?"
          )) return;

          await rpc("abrir_hornada", {
            p_hornada_id: hornada.id
          });

          await cargar();

          aviso("Hornada abierta correctamente.");

        }, "confirmar")
      );

    } else {

      for (const producto of hornada.productos) {

        tarjeta.appendChild(
          mostrarProducto(hornada, producto)
        );

      }

    }

    if (hornada.estado === "abierta") {

      if (cierreVencido(hornada)) {

        tarjeta.appendChild(
          nodo("p",
            "El horario de pedidos ha terminado."
          )
        );

      }

      tarjeta.appendChild(
        boton("Cerrar pedidos anticipados", async () => {

          if (!window.confirm(
            "¿Cerrar esta hornada para nuevos pedidos?"
          )) return;

          await rpc("cerrar_hornada", {
            p_hornada_id: hornada.id
          });

          await cargar();

          aviso("Hornada cerrada correctamente.");

        }, "cancelar")
      );

    }

    if (hornada.estado === "cerrada") {

      const haySobrantes = hornada.productos.some(
        p => Number(p.disponibles) > 0
      );

      const hayTransferenciasPendientes =
        hornada.productos.some(p =>
          Boolean(leerPendiente(
            claveTransferencia(hornada, p)
          ))
        );

      if (!fechaPermitida(hornada)) {

        tarjeta.appendChild(
          nodo("p",
            "Pedidos cerrados. La transferencia de sobrantes y la finalización estarán disponibles a partir de la fecha de entrega.",
            "estado"
          )
        );

      } else if (hayTransferenciasPendientes) {

        tarjeta.appendChild(
          nodo("p",
            "Primero verifica las transferencias pendientes.",
            "estado"
          )
        );

      } else if (haySobrantes) {

        tarjeta.appendChild(
          nodo("p",
            "Existen sobrantes pendientes de resolver antes de finalizar.",
            "estado"
          )
        );

      } else {

        tarjeta.appendChild(
          boton("Finalizar hornada", async () => {

            if (!fechaPermitida(hornada)) {

              throw new Error(
                "Todavía no puedes finalizar esta hornada"
              );

            }

            if (!window.confirm(
              "¿Finalizar definitivamente esta hornada? Verifica que todos los pedidos estén entregados o cancelados."
            )) return;

            await rpc("finalizar_hornada", {
              p_hornada_id: hornada.id
            });

            await cargar();

            aviso("Hornada finalizada correctamente.");

          }, "confirmar")
        );

      }

    }

    if (hornada.estado === "finalizada") {

      tarjeta.appendChild(
        nodo("p",
          "Hornada finalizada. Historial conservado.",
          "estado"
        )
      );

    }

    return tarjeta;
  }

  async function cargar() {

    if (!autorizado()) return;

    const turno = revision;

    aviso("Cargando hornadas...");

    const [datos, catalogo] = await Promise.all([

      rpc("consultar_hornadas_admin"),

      contexto.db.from("productos")
        .select("id,nombre,activo")
        .order("id")

    ]);

    if (catalogo.error) throw catalogo.error;

    if (!autorizado() || turno !== revision) return;

    const contenedor = contexto.contenedor;

    contenedor.replaceChildren();

    contenedor.appendChild(
      formularioNueva()
    );

    contenedor.appendChild(
      nodo("h2", "Administrar hornadas")
    );

    contenedor.appendChild(
      boton("Actualizar hornadas", cargar)
    );

    const hornadas = agrupar(datos);

    if (!hornadas.length) {

      contenedor.appendChild(
        nodo("p",
          "Todavía no hay hornadas registradas."
        )
      );

    }

    for (const hornada of hornadas) {

      contenedor.appendChild(
        tarjetaHornada(
          hornada, catalogo.data || []
        )
      );

    }

    aviso("Hornadas actualizadas.");

  }

  function iniciar(opciones) {

    limpiar();

    contexto = opciones;

  }

  function limpiar() {

    revision++;
    ocupado = false;

    if (contexto?.contenedor) {

      contexto.contenedor.replaceChildren();

    }

    contexto = null;

    pendientes.clear();

  }

  return Object.freeze({
    iniciar,
    cargar: () => ejecutar(cargar),
    limpiar
  });

})();
