export type Confianza = "alta" | "media" | "baja";
/** ia: la eligió Claude · sin_ia: no hay IA configurada · respaldo: la IA falló y se usaron palabras clave. */
export type Modo = "ia" | "sin_ia" | "respaldo";

/** Valor de ruta_id cuando ninguna ruta de la matriz encaja. */
export const NINGUNA = "ninguna";

/** Máximo de preguntas aclaratorias por caso (R3). */
export const MAX_PREGUNTAS = 2;

export interface PreguntaRespondida {
  readonly pregunta: string;
  readonly respuesta: string;
}

export interface Clasificacion {
  /** Id de una ruta de la matriz o NINGUNA. */
  readonly ruta_id: string;
  readonly confianza: Confianza;
  readonly urgente: boolean;
  readonly pregunta_aclaratoria: string | null;
  readonly resumen: string | null;
  readonly modo: Modo;
}

/** Puerto: elige una ruta para el relato. Las implementaciones viven en src/server/ o en el dominio (sin IA). */
export interface Clasificador {
  clasificar(texto: string, respuestas: ReadonlyArray<PreguntaRespondida>): Promise<Clasificacion>;
}
