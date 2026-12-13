import { z } from "zod";
import type { Resultado } from "@/domain/orientar";
import { NormaSchema, type Ruta } from "@/domain/rutas";
import { PUERTAS } from "@/domain/puertas";
import { IDS_TIPO_SITIO } from "@/domain/tipos-sitio";

/** Campos de la ruta que ve el cliente. Lista explícita: un campo nuevo de la matriz no se expone sin querer. */
const CAMPOS_PUBLICOS = [
  "id",
  "problema",
  "autoridad",
  "por_que",
  "normas",
  "conciliacion_previa",
  "conciliacion_texto",
  "pasos",
  "documentos",
  "alternativas",
  "sitios",
  "costo",
  "derivar_a_humano_si",
  "urgente",
  "plantilla",
  "validado",
  "puerta",
  "puertas_alternativas",
  "mensaje_empatico",
  "explicacion",
  "fecha_revision",
] as const satisfies ReadonlyArray<keyof Ruta>;

export type RutaPublica = Pick<Ruta, (typeof CAMPOS_PUBLICOS)[number]>;

export type RespuestaPublica =
  | Extract<Resultado, { tipo: "pregunta" }>
  | (Omit<Extract<Resultado, { tipo: "ruta" }>, "ruta"> & { readonly ruta: RutaPublica });

function rutaPublica(ruta: Ruta): RutaPublica {
  return Object.fromEntries(CAMPOS_PUBLICOS.map((c) => [c, ruta[c]])) as RutaPublica;
}

/** Lo que devuelve /api/orientar: la tarjeta sin la lógica interna del clasificador. */
export function aRespuestaPublica(resultado: Resultado): RespuestaPublica {
  if (resultado.tipo === "pregunta") return resultado;
  return { ...resultado, ruta: rutaPublica(resultado.ruta) };
}

const RutaPublicaSchema = z.object({
  id: z.string().min(1),
  problema: z.string(),
  autoridad: z.string().min(1),
  por_que: z.string(),
  normas: z.array(NormaSchema),
  conciliacion_previa: z.enum(["obligatoria", "recomendada", "no_aplica", "depende"]),
  conciliacion_texto: z.string(),
  pasos: z.array(z.string()).min(1),
  documentos: z.array(z.string()),
  alternativas: z.array(z.string()),
  sitios: z.array(z.enum(IDS_TIPO_SITIO)),
  costo: z.string(),
  derivar_a_humano_si: z.array(z.string()),
  urgente: z.boolean(),
  plantilla: z.string().optional(),
  validado: z.boolean(),
  puerta: z.enum(PUERTAS),
  puertas_alternativas: z.array(z.enum(PUERTAS)),
  mensaje_empatico: z.string().optional(),
  explicacion: z.array(z.string()),
  fecha_revision: z.string().optional(),
});

const ModoSchema = z.enum(["ia", "sin_ia", "respaldo"]);

/**
 * Forma de lo que devuelve /api/orientar, para que el cliente la valide antes de
 * mostrar nada: una respuesta a medias nunca se convierte en tarjeta. Sin lógica.
 */
export const RespuestaPublicaSchema: z.ZodType<RespuestaPublica> = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("pregunta"), pregunta: z.string().min(1), modo: ModoSchema, ms: z.number() }),
  z.object({
    tipo: z.literal("ruta"),
    ruta: RutaPublicaSchema,
    derivado: z.boolean(),
    urgente: z.boolean(),
    confianza: z.enum(["alta", "media", "baja"]),
    resumen: z.string().nullable(),
    modo: ModoSchema,
    ms: z.number(),
  }),
]);
