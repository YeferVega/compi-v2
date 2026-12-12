import {
  MAX_PREGUNTAS,
  NINGUNA,
  type Clasificador,
  type Confianza,
  type Modo,
  type PreguntaRespondida,
} from "@/domain/clasificacion";
import { RUTA_HUMANO, type Matriz, type Ruta } from "@/domain/rutas";

export interface Entrada {
  readonly texto: string;
  readonly respuestas: ReadonlyArray<PreguntaRespondida>;
}

export interface Dependencias {
  readonly clasificador: Clasificador;
  readonly matriz: Matriz;
  /** Milisegundos; se inyecta para que el dominio sea determinista. */
  readonly reloj: () => number;
}

export type Resultado =
  | {
      readonly tipo: "pregunta";
      readonly pregunta: string;
      readonly modo: Modo;
      readonly ms: number;
    }
  | {
      readonly tipo: "ruta";
      readonly ruta: Ruta;
      /** true si se pasó a una persona por falta de certeza. */
      readonly derivado: boolean;
      readonly urgente: boolean;
      readonly confianza: Confianza;
      readonly resumen: string | null;
      readonly modo: Modo;
      readonly ms: number;
    };

/**
 * Decide qué ve la persona: una pregunta aclaratoria, su ruta o la derivación
 * a una persona. El contenido de la respuesta sale siempre de la matriz (R1).
 */
export async function orientar(entrada: Entrada, { clasificador, matriz, reloj }: Dependencias): Promise<Resultado> {
  const inicio = reloj();
  const c = await clasificador.clasificar(entrada.texto, entrada.respuestas);
  const ms = reloj() - inicio;
  const base = { confianza: c.confianza, resumen: c.resumen, modo: c.modo, ms };

  const elegida = c.ruta_id === NINGUNA ? undefined : matriz.porId(c.ruta_id);
  const ruta = elegida && elegida.id !== RUTA_HUMANO ? elegida : undefined;

  // R2. Riesgo para la persona: nada de preguntas.
  if (c.urgente) {
    return { tipo: "ruta", ruta: ruta ?? matriz.humano(), derivado: !ruta, urgente: true, ...base };
  }

  // R3. Falta un dato que cambia la ruta y quedan preguntas.
  if (c.pregunta_aclaratoria && entrada.respuestas.length < MAX_PREGUNTAS) {
    return { tipo: "pregunta", pregunta: c.pregunta_aclaratoria, modo: c.modo, ms };
  }

  // R4. Sin certeza: pasar a una persona en vez de adivinar.
  if (!ruta || c.confianza === "baja") {
    return { tipo: "ruta", ruta: matriz.humano(), derivado: true, urgente: false, ...base };
  }

  return { tipo: "ruta", ruta, derivado: false, urgente: ruta.urgente, ...base };
}
