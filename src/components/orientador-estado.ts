import { MAX_PREGUNTAS, type PreguntaRespondida } from "@/domain/clasificacion";
import { RespuestaPublicaSchema, type RespuestaPublica } from "@/domain/respuesta-publica";

/** Lógica pura del Orientador (sin React ni red), para poder probarla. */

export type Pantalla =
  | { readonly tipo: "relato" }
  | { readonly tipo: "pregunta"; readonly pregunta: string }
  | { readonly tipo: "ruta"; readonly respuesta: Extract<RespuestaPublica, { tipo: "ruta" }> };

/** Lo que se envía a /api/orientar; `n` identifica la consulta para ignorar respuestas viejas. */
export interface Peticion {
  readonly n: number;
  readonly texto: string;
  readonly respuestas: ReadonlyArray<PreguntaRespondida>;
}

export interface EstadoOrientador {
  readonly pantalla: Pantalla;
  readonly texto: string;
  /** Respuestas dadas a las preguntas aclaratorias (≤ 2, R3). */
  readonly respuestas: ReadonlyArray<PreguntaRespondida>;
  /** Consulta en vuelo; null si no hay ninguna (es lo mismo que "no está cargando"). */
  readonly peticion: Peticion | null;
  readonly error: string | null;
  /** Número de la última consulta abierta. */
  readonly consulta: number;
}

export type EventoOrientador =
  | { readonly tipo: "ESCRIBIR"; readonly texto: string }
  /** Texto dictado: se agrega al que ya había. */
  | { readonly tipo: "AGREGAR_TEXTO"; readonly texto: string }
  | { readonly tipo: "ENVIAR" }
  | { readonly tipo: "RESPONDER"; readonly valor: string }
  | { readonly tipo: "LLEGÓ"; readonly n: number; readonly respuesta: RespuestaPublica }
  | { readonly tipo: "FALLÓ"; readonly n: number; readonly mensaje: string }
  | { readonly tipo: "REINICIAR" };

export const MIN_CARACTERES = 3;
export const MENSAJE_POCO_TEXTO = "Cuéntenos un poco más sobre su problema.";
export const MENSAJE_GENERICO = "No pudimos orientarle ahora. Intente de nuevo.";
export const MENSAJE_SIN_CONEXION = "No hay conexión. Revise su internet e intente de nuevo.";
export const MENSAJE_HABLE_CON_PERSONA =
  "No pudimos entender su caso. Hable con una persona en una Casa de Justicia o en un consultorio jurídico.";

export const ESTADO_INICIAL: EstadoOrientador = {
  pantalla: { tipo: "relato" },
  texto: "",
  respuestas: [],
  peticion: null,
  error: null,
  consulta: 0,
};

function abrir(e: EstadoOrientador, respuestas: ReadonlyArray<PreguntaRespondida>): EstadoOrientador {
  const n = e.consulta + 1;
  return { ...e, respuestas, error: null, consulta: n, peticion: { n, texto: e.texto, respuestas } };
}

export function reducir(e: EstadoOrientador, ev: EventoOrientador): EstadoOrientador {
  switch (ev.tipo) {
    case "ESCRIBIR":
      return e.peticion ? e : { ...e, texto: ev.texto };

    case "AGREGAR_TEXTO": {
      if (e.peticion) return e;
      const previo = e.texto.trim();
      return { ...e, texto: previo ? `${previo} ${ev.texto}` : ev.texto };
    }

    case "ENVIAR":
      if (e.peticion || e.pantalla.tipo !== "relato") return e;
      if (e.texto.trim().length < MIN_CARACTERES) return { ...e, error: MENSAJE_POCO_TEXTO };
      return abrir(e, []);

    case "RESPONDER": {
      const valor = ev.valor.trim();
      if (e.peticion || e.pantalla.tipo !== "pregunta" || !valor) return e;
      if (e.respuestas.length >= MAX_PREGUNTAS) return e; // R3: nunca una tercera
      return abrir(e, [...e.respuestas, { pregunta: e.pantalla.pregunta, respuesta: valor }]);
    }

    case "LLEGÓ": {
      if (!e.peticion || ev.n !== e.peticion.n) return e;
      const base = { ...e, peticion: null, error: null };
      if (ev.respuesta.tipo === "ruta") return { ...base, pantalla: { tipo: "ruta", respuesta: ev.respuesta } };
      // Falla cerrado: con el tope de preguntas agotado se deriva a una persona, no se pregunta más.
      if (e.respuestas.length >= MAX_PREGUNTAS) {
        return { ...base, pantalla: { tipo: "relato" }, respuestas: [], error: MENSAJE_HABLE_CON_PERSONA };
      }
      return { ...base, pantalla: { tipo: "pregunta", pregunta: ev.respuesta.pregunta } };
    }

    case "FALLÓ": {
      if (!e.peticion || ev.n !== e.peticion.n) return e;
      // La respuesta que no llegó a procesarse no cuenta para el tope: se puede reintentar.
      const respuestas = e.pantalla.tipo === "pregunta" ? e.respuestas.slice(0, -1) : e.respuestas;
      return { ...e, peticion: null, respuestas, error: ev.mensaje };
    }

    case "REINICIAR":
      return { ...ESTADO_INICIAL, consulta: e.consulta + 1 };
  }
}

export type Interpretacion =
  | { readonly tipo: "respuesta"; readonly respuesta: RespuestaPublica }
  | { readonly tipo: "error"; readonly mensaje: string };

/** Traduce lo que respondió /api/orientar. Una respuesta que no pasa el esquema nunca llega a la tarjeta. */
export function interpretarOrientacion(status: number, cuerpo: unknown): Interpretacion {
  if (status === 200) {
    const valida = RespuestaPublicaSchema.safeParse(cuerpo);
    return valida.success ? { tipo: "respuesta", respuesta: valida.data } : { tipo: "error", mensaje: MENSAJE_GENERICO };
  }
  const error = (cuerpo as { error?: unknown } | null)?.error;
  if ([400, 408, 413].includes(status) && typeof error === "string" && error.trim()) {
    return { tipo: "error", mensaje: error };
  }
  return { tipo: "error", mensaje: MENSAJE_GENERICO };
}
