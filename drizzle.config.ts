import { defineConfig } from "drizzle-kit";

// Las migraciones se escriben a mano (extensiones, columna generada, rol de lectura):
// `npx drizzle-kit generate --custom --name=<nombre>` crea el archivo vacío y lo registra en el journal.
// Para migrar se usa el dueño del esquema (DATABASE_URL_MIGRACION), nunca la conexión de la app ni la de ingesta.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL_MIGRACION ?? "" },
});
