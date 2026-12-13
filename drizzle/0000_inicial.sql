-- Contenido de LegalApp (Fase 3). Rollback: drizzle/0000_inicial.down.sql
CREATE EXTENSION IF NOT EXISTS unaccent;
--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
-- unaccent() es STABLE y no sirve en columnas generadas ni índices: envoltura IMMUTABLE
-- con diccionario y esquema explícitos (no depende del search_path).
CREATE OR REPLACE FUNCTION public.f_unaccent(text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  AS $$ SELECT public.unaccent('public.unaccent'::regdictionary, $1) $$;
--> statement-breakpoint
CREATE TABLE public.contenido (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  fuente text NOT NULL,
  fuente_url text NOT NULL UNIQUE,
  tipo text NOT NULL CHECK (tipo IN ('tramite', 'faq', 'glosario', 'minuta')),
  titulo text NOT NULL,
  pregunta text,
  respuesta_md text NOT NULL,
  entidad text,
  categoria text,
  hash text NOT NULL,
  fecha_captura timestamptz NOT NULL,
  tsv tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('spanish'::regconfig, public.f_unaccent(titulo)), 'A') ||
    setweight(to_tsvector('spanish'::regconfig, public.f_unaccent(coalesce(pregunta, ''))), 'A') ||
    setweight(to_tsvector('spanish'::regconfig, public.f_unaccent(respuesta_md)), 'B')
  ) STORED
);
--> statement-breakpoint
CREATE INDEX contenido_fuente_idx ON public.contenido (fuente);
--> statement-breakpoint
CREATE INDEX contenido_tsv_idx ON public.contenido USING gin (tsv);
--> statement-breakpoint
CREATE INDEX contenido_titulo_trgm_idx ON public.contenido USING gin (public.f_unaccent(lower(titulo)) gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX contenido_pregunta_trgm_idx ON public.contenido USING gin (public.f_unaccent(lower(coalesce(pregunta, ''))) gin_trgm_ops);
--> statement-breakpoint
-- Nadie más que el dueño crea objetos en public (cerrado por defecto desde PG15; se fija por robustez).
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
--> statement-breakpoint
-- Roles sin login: los usuarios con login se crean en Neon y se les asigna uno de estos roles.
--   compi_lectura → la app (DATABASE_URL)         compi_ingesta → npm run ingesta (DATABASE_URL_INGESTA)
--   El dueño del esquema solo migra (DATABASE_URL_MIGRACION).
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'compi_lectura') THEN
    CREATE ROLE compi_lectura NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'compi_ingesta') THEN
    CREATE ROLE compi_ingesta NOLOGIN;
  END IF;
END $$;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO compi_lectura;
--> statement-breakpoint
GRANT SELECT ON public.contenido TO compi_lectura;
--> statement-breakpoint
-- Ingesta: lee, inserta y actualiza. Sin DELETE, TRUNCATE ni DDL (nunca borra, R9).
GRANT USAGE ON SCHEMA public TO compi_ingesta;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON public.contenido TO compi_ingesta;
