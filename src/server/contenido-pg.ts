import "server-only";
import { eq, sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { contenido } from "@/db/schema";
import type { ContenidoRepositorio } from "@/domain/contenido";

/** Filas por sentencia: lejos del límite de parámetros de Postgres (65 535). */
const BLOQUE = 100;

/** Repositorio sobre cualquier Postgres de Drizzle (Neon en producción, PGlite en pruebas). */
export function crearContenidoPg<E extends Record<string, unknown>>(
  db: PgDatabase<PgQueryResultHKT, E>,
): ContenidoRepositorio {
  return {
    async hashes(fuente) {
      const filas = await db
        .select({ url: contenido.fuente_url, hash: contenido.hash })
        .from(contenido)
        .where(eq(contenido.fuente, fuente));
      return new Map(filas.map((f) => [f.url, f.hash]));
    },

    async guardar(items) {
      for (let i = 0; i < items.length; i += BLOQUE) {
        const bloque = items.slice(i, i + BLOQUE);
        await db
          .insert(contenido)
          .values(bloque.map((item) => ({ ...item })))
          .onConflictDoUpdate({
            target: contenido.fuente_url,
            set: {
              fuente: sql`excluded.fuente`,
              tipo: sql`excluded.tipo`,
              titulo: sql`excluded.titulo`,
              pregunta: sql`excluded.pregunta`,
              respuesta_md: sql`excluded.respuesta_md`,
              entidad: sql`excluded.entidad`,
              categoria: sql`excluded.categoria`,
              hash: sql`excluded.hash`,
              fecha_captura: sql`excluded.fecha_captura`,
            },
            // Idempotente: si el contenido no cambió, la fila no se toca (R9).
            setWhere: sql`${contenido.hash} <> excluded.hash`,
          });
      }
    },
  };
}

/**
 * true si el usuario de esta conexión puede modificar `contenido` (insertar, actualizar, borrar o vaciar).
 * La app debe conectarse con un usuario de `compi_lectura`: si da true, la configuración está mal.
 */
export async function puedeEscribir<E extends Record<string, unknown>>(db: PgDatabase<PgQueryResultHKT, E>): Promise<boolean> {
  const filas = await db.execute<{ escribe: boolean }>(
    sql`SELECT has_table_privilege(current_user, 'public.contenido', 'INSERT')
           OR has_table_privilege(current_user, 'public.contenido', 'UPDATE')
           OR has_table_privilege(current_user, 'public.contenido', 'DELETE')
           OR has_table_privilege(current_user, 'public.contenido', 'TRUNCATE') AS escribe`,
  );
  const resultado = filas as unknown as { rows?: { escribe: boolean }[] } | { escribe: boolean }[];
  const fila = Array.isArray(resultado) ? resultado[0] : resultado.rows?.[0];
  return fila?.escribe === true;
}
