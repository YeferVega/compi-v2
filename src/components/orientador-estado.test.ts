import { describe, expect, it } from "vitest";
import {
  ESTADO_INICIAL,
  interpretarOrientacion,
  reducir,
  type EstadoOrientador,
  type EventoOrientador,
} from "@/components/orientador-estado";
import { MATRIZ } from "@/domain/matriz";
import { aRespuestaPublica, type RespuestaPublica } from "@/domain/respuesta-publica";

const rutaArriendo = MATRIZ.porId("arriendo_vivienda");
if (!rutaArriendo) throw new Error("falta arriendo_vivienda");

const pregunta: RespuestaPublica = { tipo: "pregunta", pregunta: "¿Hay contrato?", modo: "ia", ms: 1 };
const conRuta: RespuestaPublica = aRespuestaPublica({
  tipo: "ruta",
  ruta: rutaArriendo,
  derivado: false,
  urgente: false,
  confianza: "alta",
  resumen: null,
  modo: "ia",
  ms: 1,
});

function aplicar(estado: EstadoOrientador, ...eventos: EventoOrientador[]): EstadoOrientador {
  return eventos.reduce(reducir, estado);
}
const conTexto = (t: string) => aplicar(ESTADO_INICIAL, { tipo: "ESCRIBIR", texto: t });

describe("ENVIAR", () => {
  it("con menos de 3 caracteres muestra un error local y no pide nada a la red", () => {
    const e = aplicar(conTexto("ab "), { tipo: "ENVIAR" });
    expect(e.peticion).toBeNull();
    expect(e.error).toMatch(/un poco más/);
  });

  it("con 3 caracteres (límite exacto) abre la petición 1 sin respuestas", () => {
    const e = aplicar(conTexto("abc"), { tipo: "ENVIAR" });
    expect(e.peticion).toEqual({ n: 1, texto: "abc", respuestas: [] });
    expect(e.error).toBeNull();
  });

  it("si ya está cargando, el doble toque se ignora", () => {
    const uno = aplicar(conTexto("abc"), { tipo: "ENVIAR" });
    expect(reducir(uno, { tipo: "ENVIAR" })).toBe(uno);
  });

  it("ESCRIBIR no cambia el texto mientras se envía", () => {
    const uno = aplicar(conTexto("abc"), { tipo: "ENVIAR" });
    expect(reducir(uno, { tipo: "ESCRIBIR", texto: "otro" }).texto).toBe("abc");
  });
});

describe("AGREGAR_TEXTO (dictado)", () => {
  it("agrega lo dictado al texto que ya había", () => {
    expect(aplicar(conTexto("Hola"), { tipo: "AGREGAR_TEXTO", texto: "mundo" }).texto).toBe("Hola mundo");
    expect(aplicar(ESTADO_INICIAL, { tipo: "AGREGAR_TEXTO", texto: "solo voz" }).texto).toBe("solo voz");
  });
});

describe("LLEGÓ", () => {
  it("una pregunta lleva a la pantalla de pregunta con el foco para el título", () => {
    const e = aplicar(conTexto("abc"), { tipo: "ENVIAR" }, { tipo: "LLEGÓ", n: 1, respuesta: pregunta });
    expect(e.pantalla).toEqual({ tipo: "pregunta", pregunta: "¿Hay contrato?" });
    expect(e.peticion).toBeNull();
  });

  it("una ruta lleva a la tarjeta", () => {
    const e = aplicar(conTexto("abc"), { tipo: "ENVIAR" }, { tipo: "LLEGÓ", n: 1, respuesta: conRuta });
    expect(e.pantalla).toEqual({ tipo: "ruta", respuesta: conRuta });
  });

  it("una respuesta con un n viejo (después de reiniciar) se ignora", () => {
    const enviado = aplicar(conTexto("abc"), { tipo: "ENVIAR" });
    const e = aplicar(enviado, { tipo: "REINICIAR" }, { tipo: "LLEGÓ", n: 1, respuesta: conRuta });
    expect(e.pantalla).toEqual({ tipo: "relato" });
  });
});

describe("RESPONDER (R3: máximo 2 preguntas)", () => {
  const enPregunta = (n: number) =>
    aplicar(conTexto("abc"), { tipo: "ENVIAR" }, { tipo: "LLEGÓ", n, respuesta: pregunta });

  it("'No sé' se envía como respuesta", () => {
    const e = aplicar(enPregunta(1), { tipo: "RESPONDER", valor: "No sé" });
    expect(e.peticion?.respuestas).toEqual([{ pregunta: "¿Hay contrato?", respuesta: "No sé" }]);
  });

  it("una respuesta vacía no se envía", () => {
    const base = enPregunta(1);
    expect(reducir(base, { tipo: "RESPONDER", valor: "  " })).toBe(base);
  });

  it("nunca se envía una tercera respuesta", () => {
    const e = aplicar(
      conTexto("abc"),
      { tipo: "ENVIAR" },
      { tipo: "LLEGÓ", n: 1, respuesta: pregunta },
      { tipo: "RESPONDER", valor: "sí" },
      { tipo: "LLEGÓ", n: 2, respuesta: pregunta },
      { tipo: "RESPONDER", valor: "no" },
    );
    expect(e.peticion?.respuestas).toHaveLength(2);
    const forzado: EstadoOrientador = {
      ...ESTADO_INICIAL,
      pantalla: { tipo: "pregunta", pregunta: "x" },
      respuestas: [
        { pregunta: "a", respuesta: "1" },
        { pregunta: "b", respuesta: "2" },
      ],
    };
    const bloqueado = reducir(forzado, { tipo: "RESPONDER", valor: "tercera" });
    expect(bloqueado.peticion).toBeNull();
  });

  it("si llega una pregunta con 2 respuestas ya enviadas, falla cerrado con 'Hable con una persona'", () => {
    const e = aplicar(
      conTexto("abc"),
      { tipo: "ENVIAR" },
      { tipo: "LLEGÓ", n: 1, respuesta: pregunta },
      { tipo: "RESPONDER", valor: "sí" },
      { tipo: "LLEGÓ", n: 2, respuesta: pregunta },
      { tipo: "RESPONDER", valor: "no" },
      { tipo: "LLEGÓ", n: 3, respuesta: pregunta },
    );
    expect(e.pantalla.tipo).not.toBe("ruta");
    expect(e.error).toMatch(/Hable con una persona/);
    expect(e.peticion).toBeNull();
  });

  it("si falla la red, la última respuesta se descarta para poder reintentar sin pasar el tope", () => {
    const e = aplicar(
      enPregunta(1),
      { tipo: "RESPONDER", valor: "sí" },
      { tipo: "FALLÓ", n: 2, mensaje: "No hay conexión" },
    );
    expect(e.pantalla.tipo).toBe("pregunta");
    expect(e.error).toBe("No hay conexión");
    expect(e.peticion).toBeNull();
    const otra = reducir(e, { tipo: "RESPONDER", valor: "sí" });
    expect(otra.peticion?.respuestas).toHaveLength(1);
  });
});

describe("FALLÓ", () => {
  it("conserva el texto y reactiva el botón", () => {
    const e = aplicar(conTexto("mi caso"), { tipo: "ENVIAR" }, { tipo: "FALLÓ", n: 1, mensaje: "Sin red" });
    expect(e.texto).toBe("mi caso");
    expect(e.peticion).toBeNull();
    expect(e.error).toBe("Sin red");
  });

  it("un fallo con n viejo se ignora", () => {
    const e = aplicar(conTexto("abc"), { tipo: "ENVIAR" }, { tipo: "REINICIAR" }, { tipo: "FALLÓ", n: 1, mensaje: "x" });
    expect(e.error).toBeNull();
  });
});

describe("REINICIAR", () => {
  it("borra el relato, las respuestas y el error", () => {
    const e = aplicar(conTexto("abc"), { tipo: "ENVIAR" }, { tipo: "LLEGÓ", n: 1, respuesta: conRuta }, { tipo: "REINICIAR" });
    expect(e).toMatchObject({ pantalla: { tipo: "relato" }, texto: "", respuestas: [], peticion: null, error: null });
  });
});

describe("interpretarOrientacion", () => {
  it("200 con una respuesta válida la devuelve", () => {
    const r = interpretarOrientacion(200, JSON.parse(JSON.stringify(conRuta)));
    expect(r).toEqual({ tipo: "respuesta", respuesta: conRuta });
  });

  it("200 con una respuesta que no pasa el esquema da un error genérico, nunca una tarjeta a medias", () => {
    const r = interpretarOrientacion(200, { tipo: "ruta", ruta: { id: "x", autoridad: "Alguien" } });
    expect(r.tipo).toBe("error");
  });

  it.each([400, 408, 413])("%i muestra el mensaje del servidor", (status) => {
    expect(interpretarOrientacion(status, { error: "Mensaje claro" })).toEqual({ tipo: "error", mensaje: "Mensaje claro" });
  });

  it("500 muestra un mensaje genérico, sin el del servidor", () => {
    const r = interpretarOrientacion(500, { error: "traza interna" });
    expect(r.tipo === "error" && r.mensaje).not.toContain("traza");
    expect(r.tipo).toBe("error");
  });

  it("un cuerpo que no es JSON da el error genérico", () => {
    expect(interpretarOrientacion(200, null).tipo).toBe("error");
    expect(interpretarOrientacion(400, null).tipo).toBe("error");
  });
});
