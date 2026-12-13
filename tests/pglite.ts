import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

/** Postgres en memoria (WASM) con las extensiones de la migración, ya migrado. */
export async function baseDePrueba() {
  const client = new PGlite({ extensions: { unaccent, pg_trgm } });
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: "drizzle" });
  return { client, db };
}

/** El `down` no lo maneja drizzle: se aplica a mano y se quita del registro. */
export async function deshacerInicial(client: PGlite) {
  await client.exec(readFileSync("drizzle/0000_inicial.down.sql", "utf8"));
  await client.exec("DELETE FROM drizzle.__drizzle_migrations");
}
