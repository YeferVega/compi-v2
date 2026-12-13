import type { RespuestaPublica } from "@/domain/respuesta-publica";

/** Largo máximo de la consulta a la FAQ (contrato de la Fase 4). */
export const MAX_CONSULTA = 200;

/**
 * Consulta para las preguntas frecuentes relacionadas, o null si no deben mostrarse.
 * Es siempre `ruta.problema` (texto de la matriz): `q` va en la URL y el relato de la
 * persona no puede quedar en logs (R6, R11). Con urgencia o derivación no se muestra FAQ.
 */
export function consultaRelacionadas(respuesta: RespuestaPublica): string | null {
  if (respuesta.tipo !== "ruta" || respuesta.urgente || respuesta.derivado || respuesta.ruta.urgente) return null;
  return respuesta.ruta.problema.slice(0, MAX_CONSULTA);
}
