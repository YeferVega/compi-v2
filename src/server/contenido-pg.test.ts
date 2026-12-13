import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { ItemGuardado } from "@/domain/contenido";
import { crearContenidoPg, puedeEscribir } from "@/server/contenido-pg";
import { baseDePrueba, deshacerInicial } from "../../tests/pglite";

const FECHA = new Date("2026-12-12T12:00:00Z");

function fila(n: number, cambios: Partial<ItemGuardado> = {}): ItemGuardado {
  return {
    fuente: "legalapp",
    fuente_url: `https://www.minjusticia.gov.co/legalapp/tramite-${n}`,
    tipo: "tramite",
    titulo: `Depósito del arriendo ${n}`,
    pregunta: "¿Cómo recupero el depósito?",
    respuesta_md: "Pida la devolución por escrito.",
    entidad: "Ministerio de Justicia",
    categoria: null,
    hash: `h${n}`,
    fecha_captura: FECHA,
    ...cambios,
  };
}

// PGlite tarda unos segundos en arrancar: una instancia por archivo, vaciada entre pruebas.
let client: PGlite;
let db: Awaited<ReturnType<typeof baseDePrueba>>["db"];
beforeAll(async () => {
  ({ client, db } = await baseDePrueba());
}, 60_000);
beforeEach(async () => {
  await client.exec("TRUNCATE public.contenido");
});

describe("migración 0000_inicial (CA30)", () => {
  it("sube, baja y vuelve a subir sin error", { timeout: 60_000 }, async () => {
    const { client } = await baseDePrueba();
    await deshacerInicial(client);
    const tablas = await client.query("SELECT to_regclass('public.contenido') AS t");
    expect(tablas.rows[0]).toEqual({ t: null });
    await migrate(drizzle(client), { migrationsFolder: "drizzle" });
    const otra = await client.query("SELECT to_regclass('public.contenido') AS t");
    expect(otra.rows[0]).toEqual({ t: "contenido" });
  });

  it("compi_lectura puede leer pero no escribir ni borrar", async () => {
    await crearContenidoPg(db).guardar([fila(1)]);
    await client.exec("SET ROLE compi_lectura");
    const leidas = await client.query("SELECT count(*)::int AS n FROM contenido");
    expect(leidas.rows[0]).toEqual({ n: 1 });
    await expect(client.query("INSERT INTO contenido (fuente) VALUES ('x')")).rejects.toThrow(/permission denied/);
    await expect(client.query("DELETE FROM contenido")).rejects.toThrow(/permission denied/);
    await client.exec("RESET ROLE");
  });

  it("compi_ingesta puede leer, insertar y actualizar, pero no borrar ni cambiar el esquema (seguridad M2)", async () => {
    await client.exec("SET ROLE compi_ingesta");
    try {
      const repo = crearContenidoPg(db);
      await repo.guardar([fila(1)]);
      await repo.guardar([fila(1, { hash: "otro", titulo: "Cambiado" })]);
      expect(Object.fromEntries(await repo.hashes("legalapp"))).toEqual({ [fila(1).fuente_url]: "otro" });
      await expect(client.query("DELETE FROM contenido")).rejects.toThrow(/permission denied/);
      await expect(client.query("TRUNCATE contenido")).rejects.toThrow(/permission denied/);
      await expect(client.query("DROP TABLE contenido")).rejects.toThrow(/must be owner|permission denied/);
      await expect(client.query("CREATE TABLE public.intrusa (x int)")).rejects.toThrow(/permission denied/);
    } finally {
      await client.exec("RESET ROLE");
    }
  });

  it("puedeEscribir distingue el rol de lectura del de ingesta", async () => {
    await client.exec("SET ROLE compi_lectura");
    try {
      expect(await puedeEscribir(db)).toBe(false);
    } finally {
      await client.exec("RESET ROLE");
    }
    await client.exec("SET ROLE compi_ingesta");
    try {
      expect(await puedeEscribir(db)).toBe(true);
    } finally {
      await client.exec("RESET ROLE");
    }
  });

  it("puedeEscribir también detecta un rol que solo puede borrar o vaciar la tabla", async () => {
    await client.exec("DROP ROLE IF EXISTS rol_borrador; CREATE ROLE rol_borrador NOLOGIN; GRANT USAGE ON SCHEMA public TO rol_borrador; GRANT SELECT, DELETE ON public.contenido TO rol_borrador;");
    await client.exec("DROP ROLE IF EXISTS rol_vaciador; CREATE ROLE rol_vaciador NOLOGIN; GRANT USAGE ON SCHEMA public TO rol_vaciador; GRANT SELECT, TRUNCATE ON public.contenido TO rol_vaciador;");
    for (const rol of ["rol_borrador", "rol_vaciador"]) {
      await client.exec(`SET ROLE ${rol}`);
      try {
        expect(await puedeEscribir(db)).toBe(true);
      } finally {
        await client.exec("RESET ROLE");
      }
    }
  });

  it("solo acepta los tipos conocidos", async () => {
    await expect(crearContenidoPg(db).guardar([fila(1, { tipo: "otro" as "faq" })])).rejects.toThrow();
  });

  it("tsv ignora tildes y usa el diccionario español (prepara R10)", async () => {
    await crearContenidoPg(db).guardar([fila(1)]);
    const r = await client.query(
      "SELECT count(*)::int AS n FROM contenido WHERE tsv @@ websearch_to_tsquery('spanish', f_unaccent('deposito arriendos'))",
    );
    expect(r.rows[0]).toEqual({ n: 1 });
  });

  it("el índice de trigramas tolera errores de ortografía", async () => {
    await crearContenidoPg(db).guardar([fila(1)]);
    const r = await client.query<{ s: number }>(
      "SELECT similarity(f_unaccent(lower(titulo)), f_unaccent(lower('deposito ariendo'))) AS s FROM contenido",
    );
    expect(r.rows[0]?.s).toBeGreaterThan(0.3);
  });
});

describe("crearContenidoPg", () => {
  it("CA21: guardar el mismo lote dos veces no duplica", async () => {
    const repo = crearContenidoPg(db);
    await repo.guardar([fila(1), fila(2)]);
    await repo.guardar([fila(1), fila(2)]);
    const r = await client.query("SELECT count(*)::int AS n FROM contenido");
    expect(r.rows[0]).toEqual({ n: 2 });
  });

  it("CA22: con hash distinto actualiza la fila; con el mismo hash no la toca", async () => {
    const repo = crearContenidoPg(db);
    await repo.guardar([fila(1)]);
    const otraFecha = new Date("2027-01-01T00:00:00Z");
    await repo.guardar([fila(1, { titulo: "Ignorado", fecha_captura: otraFecha })]);
    await repo.guardar([fila(2)]);
    await repo.guardar([fila(2, { hash: "nuevo", titulo: "Actualizado", fecha_captura: otraFecha })]);
    const hashes = await repo.hashes("legalapp");
    expect(Object.fromEntries(hashes)).toEqual({ [fila(1).fuente_url]: "h1", [fila(2).fuente_url]: "nuevo" });
  });

  it("hashes filtra por fuente", async () => {
    const repo = crearContenidoPg(db);
    await repo.guardar([fila(1), fila(2, { fuente: "suit", fuente_url: "https://www.suit.gov.co/t/2" })]);
    expect([...(await repo.hashes("suit")).keys()]).toEqual(["https://www.suit.gov.co/t/2"]);
  });

  it("guarda lotes grandes en varios bloques", async () => {
    await crearContenidoPg(db).guardar(Array.from({ length: 250 }, (_, i) => fila(i)));
    const r = await client.query("SELECT count(*)::int AS n FROM contenido");
    expect(r.rows[0]).toEqual({ n: 250 });
  });

  it("un lote vacío no hace nada", async () => {
    await expect(crearContenidoPg(db).guardar([])).resolves.toBeUndefined();
  });
});
