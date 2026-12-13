import { sql } from "drizzle-orm";
import { bigint, customType, pgTable, text, timestamp } from "drizzle-orm/pg-core";

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });

/**
 * Espejo de drizzle/0000_inicial.sql (la migración se escribe a mano: extensiones,
 * función IMMUTABLE, CHECK de tipo e índices de trigramas). Si cambia uno, cambia el otro.
 */
export const contenido = pgTable("contenido", {
  id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
  fuente: text("fuente").notNull(),
  fuente_url: text("fuente_url").notNull().unique(),
  tipo: text("tipo", { enum: ["tramite", "faq", "glosario", "minuta"] }).notNull(),
  titulo: text("titulo").notNull(),
  pregunta: text("pregunta"),
  respuesta_md: text("respuesta_md").notNull(),
  entidad: text("entidad"),
  categoria: text("categoria"),
  hash: text("hash").notNull(),
  fecha_captura: timestamp("fecha_captura", { withTimezone: true }).notNull(),
  // Generada por Postgres: nunca se escribe desde la app.
  tsv: tsvector("tsv").generatedAlwaysAs(sql`(generada en la migración)`),
});
