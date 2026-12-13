import { z } from "zod";

/**
 * Contenido de una plataforma del Estado (LegalApp) ya convertido a Markdown.
 * Es dato para mostrar con su fuente (R11): nunca autoridad ni instrucción para el modelo.
 */
export const TIPOS_CONTENIDO = ["tramite", "faq", "glosario", "minuta"] as const;

/**
 * Defensa en profundidad: el sitio de origen podría alterarse. Se rechaza lo que solo sirve
 * para ejecutar código al mostrarse (esquemas de enlace peligrosos, etiquetas activas,
 * manejadores de eventos). Aguas abajo el Markdown igual se muestra sin interpretar HTML.
 */
const ACTIVO = /\b(javascript|vbscript|data)\s*:|<\s*\/?\s*(script|iframe|object|embed|style|form|svg)\b|<[^>]*\son[a-z]+\s*=/i;
const textoSeguro = (min: number, max: number) =>
  z.string().trim().min(min).max(max).refine((v) => !ACTIVO.test(v), { message: "Contenido activo no permitido" });

export const ItemContenidoSchema = z.object({
  fuente: z.string().min(1).max(50),
  // Se mostrará como enlace: solo https y solo sitios del Estado colombiano.
  fuente_url: z.url({ protocol: /^https$/, hostname: /(^|\.)gov\.co$/ }).max(500),
  tipo: z.enum(TIPOS_CONTENIDO),
  titulo: textoSeguro(1, 300),
  pregunta: textoSeguro(0, 500).nullable(),
  respuesta_md: textoSeguro(1, 20_000),
  entidad: z.string().trim().max(200).nullable(),
  categoria: z.string().trim().max(100).nullable(),
});

export type ItemContenido = z.infer<typeof ItemContenidoSchema>;

export type ItemGuardado = ItemContenido & {
  readonly hash: string;
  readonly fecha_captura: Date;
};

export interface CapturaContenido {
  /** Sin validar: la fuente es externa. */
  readonly items: readonly unknown[];
  /** Páginas que no se pudieron leer (se informan; muchas abortan la ingesta, R9). */
  readonly fallos: readonly string[];
  /** Páginas pedidas (sin contar reintentos): base del porcentaje de fallos. */
  readonly paginas?: number;
  /** Motivo → cantidad (código HTTP o tipo de error), para diagnosticar sin registrar contenido. */
  readonly motivos?: Readonly<Record<string, number>>;
  /** La captura se detuvo antes de terminar (p. ej. listado cortado): no se debe escribir (R9). */
  readonly incompleta?: string;
}

/** Puerto de lectura de la plataforma (Firecrawl, SUIT…). */
export interface FuenteContenido {
  capturar(): Promise<CapturaContenido>;
}

/** Puerto de persistencia. Solo inserta o actualiza: nunca borra (R9). */
export interface ContenidoRepositorio {
  /** fuente_url → hash de lo que ya está guardado para esa fuente. */
  hashes(fuente: string): Promise<ReadonlyMap<string, string>>;
  /** Upsert por fuente_url. */
  guardar(items: readonly ItemGuardado[]): Promise<void>;
}

/** Texto canónico de lo que importa del ítem (sin fecha): base del hash. */
export function textoCanonico(item: ItemContenido): string {
  return JSON.stringify([
    item.fuente,
    item.fuente_url,
    item.tipo,
    item.titulo,
    item.pregunta,
    item.respuesta_md,
    item.entidad,
    item.categoria,
  ]);
}
