import { normalizar } from "@/domain/clasificador-sin-ia";

export type TipoFaq = "tramite" | "faq" | "glosario" | "minuta";

/** Fila que devuelve el repositorio: solo las columnas necesarias y las dos medidas de parecido. */
export interface Candidato {
  readonly fuente_url: string;
  readonly tipo: TipoFaq;
  readonly titulo: string;
  readonly pregunta: string | null;
  readonly respuesta_md: string;
  readonly entidad: string | null;
  readonly categoria: string | null;
  /** Date, o texto cuando el controlador de la BD no la convierte (neon-http). */
  readonly fecha_captura: Date | string;
  /** ts_rank_cd normalizado, en [0,1). */
  readonly rango: number;
  /** word_similarity de la consulta contra título o pregunta, en [0,1]. */
  readonly parecido: number;
}

/** Contrato público: lista blanca de 9 claves (sin id, hash, fuente ni tsv). */
export interface ItemPublico {
  readonly fuente_url: string;
  readonly tipo: TipoFaq;
  readonly titulo: string;
  readonly pregunta: string | null;
  readonly respuesta_md: string;
  readonly entidad: string | null;
  readonly categoria: string | null;
  /** ISO 8601. */
  readonly fecha_captura: string;
  readonly puntaje: number;
}

export interface Coincidencia {
  readonly mejor: ItemPublico;
  readonly alternativas: readonly ItemPublico[];
}

export interface ConsultaPreparada {
  /** Texto normalizado (sin tildes ni mayúsculas) para la similitud de trigramas. */
  readonly texto: string;
  /** Tokens [a-z0-9]{2,}, máximo 12: seguros para armar la tsquery. */
  readonly terminos: readonly string[];
}

export interface FaqRepositorio {
  buscar(texto: string, terminos: readonly string[]): Promise<readonly Candidato[]>;
}

const MAX_TERMINOS = 12;
const MAX_ALTERNATIVAS = 3;

const FACTOR_TIPO: Readonly<Record<TipoFaq, number>> = { tramite: 1, faq: 1, minuta: 0.9, glosario: 0.75 };
// Prioridad de desempate: menor número, primero.
const PRIORIDAD_TIPO: Readonly<Record<TipoFaq, number>> = { tramite: 0, faq: 1, minuta: 2, glosario: 3 };

export function prepararConsulta(q: string): ConsultaPreparada {
  const texto = normalizar(q);
  const terminos = (texto.match(/[a-z0-9]{2,}/g) ?? []).slice(0, MAX_TERMINOS);
  return { texto, terminos };
}

const redondear = (n: number) => Math.round(n * 1e6) / 1e6;

function puntaje(c: Candidato): number {
  return redondear(FACTOR_TIPO[c.tipo] * (0.6 * c.parecido + 0.4 * Math.min(Math.max(c.rango, 0), 1)));
}

/** Lista blanca: copia solo las 9 claves públicas, aunque el candidato traiga más. */
export function aItemPublico(c: Candidato, puntajeItem: number): ItemPublico {
  return {
    fuente_url: c.fuente_url,
    tipo: c.tipo,
    titulo: c.titulo,
    pregunta: c.pregunta,
    respuesta_md: c.respuesta_md,
    entidad: c.entidad,
    categoria: c.categoria,
    fecha_captura: new Date(c.fecha_captura).toISOString(),
    puntaje: redondear(puntajeItem),
  };
}

export function elegir(candidatos: readonly Candidato[], umbral: number): Coincidencia | null {
  const ordenados = candidatos
    .map((c) => ({ c, p: puntaje(c) }))
    .filter(({ p }) => p >= umbral)
    .sort(
      (a, b) =>
        b.p - a.p ||
        PRIORIDAD_TIPO[a.c.tipo] - PRIORIDAD_TIPO[b.c.tipo] ||
        (a.c.fuente_url < b.c.fuente_url ? -1 : a.c.fuente_url > b.c.fuente_url ? 1 : 0),
    );
  const [primero, ...resto] = ordenados;
  if (!primero) return null;
  return {
    mejor: aItemPublico(primero.c, primero.p),
    alternativas: resto.slice(0, MAX_ALTERNATIVAS).map(({ c, p }) => aItemPublico(c, p)),
  };
}
