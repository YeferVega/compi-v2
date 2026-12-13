import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import type { Db } from "@/server/db";

/*
 * Conexiones con permiso de escritura: SOLO para scripts/ (ingesta y migraciones).
 * ESLint prohíbe importar este archivo desde src/app, src/components y src/server/http.
 */

function conectar(variable: "DATABASE_URL_INGESTA" | "DATABASE_URL_MIGRACION"): Db {
  const url = process.env[variable];
  if (!url) throw new Error(`Falta ${variable}.`);
  return drizzle(neon(url));
}

/** Usuario con el rol `compi_ingesta`: lee, inserta y actualiza `contenido`; no borra ni cambia el esquema. */
export const dbIngesta = () => conectar("DATABASE_URL_INGESTA");

/** Dueño del esquema: solo para `npm run db:migrar`. */
export const dbMigracion = () => conectar("DATABASE_URL_MIGRACION");
