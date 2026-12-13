-- Rollback de 0000_inicial. Borra el contenido ingerido: hacer antes una rama/snapshot en Neon.
-- Después, quitar el registro: DELETE FROM drizzle.__drizzle_migrations WHERE hash = '<hash de 0000_inicial>';
-- Las extensiones se dejan (pueden usarlas otros objetos).
DROP TABLE IF EXISTS public.contenido;
DROP FUNCTION IF EXISTS public.f_unaccent(text);
DO $$ BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'compi_lectura') THEN
    REVOKE USAGE ON SCHEMA public FROM compi_lectura;
    DROP ROLE compi_lectura;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'compi_ingesta') THEN
    REVOKE USAGE ON SCHEMA public FROM compi_ingesta;
    DROP ROLE compi_ingesta;
  END IF;
END $$;
-- El REVOKE CREATE ON SCHEMA public FROM PUBLIC se deja: es el valor por defecto de PG15+.
