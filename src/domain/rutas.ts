import { z } from "zod";
import { IDS_TIPO_SITIO } from "@/domain/tipos-sitio";

/**
 * Contrato de datos de una ruta. La parte jurídica edita src/data/rutas.json;
 * este esquema lo valida al arrancar y señala el campo exacto que falla.
 */
export const NormaSchema = z.object({
  cita: z.string().min(1),
  url: z.url().optional(),
});

export const RutaSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]+$/, "El id usa solo minúsculas, números y _"),
  problema: z.string().min(1),
  /** Frases como las diría una persona; ayudan a la IA a reconocer el caso. */
  frases_tipicas: z.array(z.string()).min(1),
  /** Palabras sin tildes para el modo sin IA. */
  palabras_clave: z.array(z.string()).default([]),
  datos_que_cambian_la_ruta: z.array(z.string()).default([]),
  autoridad: z.string().min(1),
  por_que: z.string().min(1),
  normas: z.array(NormaSchema).default([]),
  conciliacion_previa: z.enum(["obligatoria", "recomendada", "no_aplica", "depende"]),
  conciliacion_texto: z.string().default(""),
  pasos: z.array(z.string()).min(1),
  documentos: z.array(z.string()).default([]),
  alternativas: z.array(z.string()).default([]),
  sitios: z.array(z.enum(IDS_TIPO_SITIO)).default([]),
  costo: z.string().default("Gratis"),
  derivar_a_humano_si: z.array(z.string()).default([]),
  urgente: z.boolean().default(false),
  /** Id de una plantilla de documento (se valida contra plantillas en T5.4). */
  plantilla: z.string().optional(),
  /** false hasta que el abogado del equipo revise la ruta. */
  validado: z.boolean().default(false),
});

export type Ruta = Readonly<z.infer<typeof RutaSchema>>;

/** Ruta a la que se deriva cuando no hay certeza: orientación con una persona. */
export const RUTA_HUMANO = "orientacion_humana";
/** Ruta que se usa cuando hay riesgo para la persona. */
export const RUTA_URGENTE = "violencia_familiar";

export interface Matriz {
  readonly rutas: ReadonlyArray<Ruta>;
  /** Ids que el clasificador puede elegir (todas menos la de derivación). */
  readonly idsElegibles: ReadonlyArray<string>;
  porId(id: string): Ruta | undefined;
  humano(): Ruta;
  urgente(): Ruta;
}

export class MatrizInvalidaError extends Error {
  override readonly name = "MatrizInvalidaError";
}

/** Valida el JSON de rutas y construye la matriz. Lanza MatrizInvalidaError con el detalle. */
export function crearMatriz(json: unknown): Matriz {
  const resultado = z.array(RutaSchema).safeParse(json);
  if (!resultado.success) {
    const detalle = resultado.error.issues
      .map((i) => `rutas.${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new MatrizInvalidaError(`src/data/rutas.json no es válido: ${detalle}`);
  }

  const rutas: ReadonlyArray<Ruta> = resultado.data;
  const porId = new Map<string, Ruta>();
  for (const ruta of rutas) {
    if (porId.has(ruta.id)) {
      throw new MatrizInvalidaError(`Ruta duplicada en src/data/rutas.json: "${ruta.id}"`);
    }
    porId.set(ruta.id, ruta);
  }

  const humano = porId.get(RUTA_HUMANO);
  const urgente = porId.get(RUTA_URGENTE);
  if (!humano) throw new MatrizInvalidaError(`Falta la ruta obligatoria "${RUTA_HUMANO}"`);
  if (!urgente) throw new MatrizInvalidaError(`Falta la ruta obligatoria "${RUTA_URGENTE}"`);

  return {
    rutas,
    idsElegibles: rutas.filter((r) => r.id !== RUTA_HUMANO).map((r) => r.id),
    porId: (id) => porId.get(id),
    humano: () => humano,
    urgente: () => urgente,
  };
}
