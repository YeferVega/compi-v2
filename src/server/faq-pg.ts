import "server-only";
import { sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type { Candidato, FaqRepositorio } from "@/domain/faq/match";

const MAX_CANDIDATOS = 20;
/** Mínimo de parecido de trigramas para entrar como candidato (tolera "ariendo"). */
const PARECIDO_MINIMO = 0.3;

type Fila = Omit<Candidato, "rango" | "parecido"> & { rango: number | string; parecido: number | string };

/**
 * Búsqueda de la FAQ: una sola consulta de solo lectura sobre `contenido`.
 * Texto y términos ya vienen normalizados (`prepararConsulta`): los términos son solo [a-z0-9].
 * El puntaje final lo calcula el dominio.
 */
export function crearFaqPg<E extends Record<string, unknown>>(db: PgDatabase<PgQueryResultHKT, E>): FaqRepositorio {
  return {
    async buscar(texto, terminos) {
      if (terminos.length === 0) return [];
      const tq = terminos.join(" | ");
      const resultado = await db.execute<Fila>(sql`
        WITH q AS (
          SELECT to_tsquery('spanish', public.f_unaccent(${tq})) AS tq,
                 public.f_unaccent(lower(${texto})) AS t
        )
        SELECT c.fuente_url, c.tipo, c.titulo, c.pregunta, c.respuesta_md, c.entidad, c.categoria, c.fecha_captura,
               ts_rank_cd(c.tsv, q.tq, 32) AS rango,
               greatest(
                 word_similarity(q.t, public.f_unaccent(lower(c.titulo))),
                 word_similarity(q.t, public.f_unaccent(lower(coalesce(c.pregunta, ''))))
               ) AS parecido
        FROM public.contenido c, q
        WHERE c.tsv @@ q.tq
           OR greatest(
                word_similarity(q.t, public.f_unaccent(lower(c.titulo))),
                word_similarity(q.t, public.f_unaccent(lower(coalesce(c.pregunta, ''))))
              ) > ${PARECIDO_MINIMO}
        ORDER BY (0.6 * greatest(
                    word_similarity(q.t, public.f_unaccent(lower(c.titulo))),
                    word_similarity(q.t, public.f_unaccent(lower(coalesce(c.pregunta, ''))))
                  ) + 0.4 * ts_rank_cd(c.tsv, q.tq, 32)) DESC, c.fuente_url
        LIMIT ${MAX_CANDIDATOS}
      `);
      const filas = Array.isArray(resultado) ? resultado : ((resultado as { rows?: Fila[] }).rows ?? []);
      return filas.map((f) => ({
        fuente_url: f.fuente_url,
        tipo: f.tipo,
        titulo: f.titulo,
        pregunta: f.pregunta,
        respuesta_md: f.respuesta_md,
        entidad: f.entidad,
        categoria: f.categoria,
        fecha_captura: f.fecha_captura,
        rango: Number(f.rango),
        parecido: Number(f.parecido),
      }));
    },
  };
}
