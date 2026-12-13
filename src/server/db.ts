import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

export type Db = ReturnType<typeof drizzle>;
let lectura: Db | null | undefined;

/**
 * Conexión de la app: usuario con el rol `compi_lectura` (solo SELECT).
 * null si no hay `DATABASE_URL`: la app sigue orientando sin "Información relacionada".
 */
export function dbLectura(): Db | null {
  if (lectura === undefined) {
    const url = process.env.DATABASE_URL;
    lectura = url ? drizzle(neon(url)) : null;
  }
  return lectura;
}
