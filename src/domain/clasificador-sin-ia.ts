import {
  NINGUNA,
  type Clasificacion,
  type Clasificador,
  type Confianza,
  type Modo,
  type PreguntaRespondida,
} from "@/domain/clasificacion";
import { RUTA_URGENTE, type Matriz } from "@/domain/rutas";

/** Minúsculas, sin tildes (ñ → n) y con espacios simples. */
export function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Modo sin IA: cuenta las palabras clave de cada ruta presentes en el texto.
 * Sirve sin clave de API y como respaldo cuando la IA falla (R5).
 */
export function clasificarSinIA(matriz: Matriz, texto: string, modo: Modo = "sin_ia"): Clasificacion {
  const t = ` ${normalizar(texto)} `;
  const puntajes = matriz.rutas
    .map((r) => ({ id: r.id, puntos: r.palabras_clave.filter((p) => t.includes(normalizar(p))).length }))
    .sort((a, b) => b.puntos - a.puntos);

  const base = { pregunta_aclaratoria: null, resumen: null, modo } as const;

  // Riesgo para la persona: gana siempre, aunque otra ruta tenga más palabras.
  const violencia = puntajes.find((p) => p.id === RUTA_URGENTE)?.puntos ?? 0;
  if (violencia > 0) {
    return { ruta_id: RUTA_URGENTE, confianza: "alta", urgente: true, ...base };
  }

  const [primera, segunda] = puntajes;
  if (!primera || primera.puntos === 0) {
    return { ruta_id: NINGUNA, confianza: "baja", urgente: false, ...base };
  }

  const empate = segunda !== undefined && segunda.puntos === primera.puntos;
  const confianza: Confianza = empate ? "baja" : primera.puntos >= 2 ? "alta" : "media";
  return { ruta_id: primera.id, confianza, urgente: false, ...base };
}

/** Puerto Clasificador sin IA: junta relato y respuestas para buscar palabras clave. */
export function clasificadorSinIA(matriz: Matriz, modo: Modo = "sin_ia"): Clasificador {
  return {
    clasificar: async (texto: string, respuestas: ReadonlyArray<PreguntaRespondida>) =>
      clasificarSinIA(matriz, [texto, ...respuestas.map((r) => r.respuesta)].join(" "), modo),
  };
}
