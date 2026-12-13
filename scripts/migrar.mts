/**
 * Aplica las migraciones de drizzle/ con el usuario dueño del esquema (DATABASE_URL_MIGRACION).
 *   npm run db:migrar
 * Rollback: drizzle/0000_inicial.down.sql (ver el encabezado). Hacer antes una rama en Neon.
 */
import nextEnv from "@next/env";
import { migrate } from "drizzle-orm/neon-http/migrator";
import { dbMigracion } from "@/server/db-ingesta";
import { tipoDeError } from "@/server/errores";

nextEnv.loadEnvConfig(process.cwd());

try {
  await migrate(dbMigracion(), { migrationsFolder: "drizzle" });
  console.log("Migraciones aplicadas.");
} catch (error) {
  console.error(`La migración falló: ${tipoDeError(error)}`);
  process.exit(1);
}
