import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { elegir, prepararConsulta, type FaqRepositorio } from "@/domain/faq/match";
import { crearContenidoPg } from "@/server/contenido-pg";
import { crearFaqPg } from "@/server/faq-pg";
import { baseDePrueba } from "../../tests/pglite";
import { CONTENIDO_FAQ } from "../../tests/fixtures/faq/contenido";

const UMBRAL = 0.35;
let client: PGlite;
let repo: FaqRepositorio;

beforeAll(async () => {
  const base = await baseDePrueba();
  client = base.client;
  await crearContenidoPg(base.db).guardar(CONTENIDO_FAQ);
  repo = crearFaqPg(base.db);
}, 60_000);

async function buscar(q: string) {
  const { texto, terminos } = prepararConsulta(q);
  return elegir(await repo.buscar(texto, terminos), UMBRAL);
}

describe("crearFaqPg con SQL real (PGlite)", () => {
  it("CA23: 'deposito ariendo' (con error) → el trámite del depósito de arriendo", async () => {
    const r = await buscar("deposito ariendo");
    expect(r?.mejor.fuente_url).toMatch(/devolucion-deposito-arriendo$/);
  });

  it("CA34 con SQL real: el glosario 'Depósito' queda en alternativas, no como mejor", async () => {
    const r = await buscar("deposito");
    expect(r?.mejor.tipo).not.toBe("glosario");
  });

  it("CA24: 'xyzzy' → sin coincidencia", async () => {
    expect(await buscar("xyzzy")).toBeNull();
  });

  it("CA33: mayúsculas y tildes dan un resultado idéntico", async () => {
    expect(await buscar("DEPÓSITO de Arriendo")).toEqual(await buscar("deposito de arriendo"));
  });

  it("encuentra por la pregunta de una FAQ", async () => {
    const r = await buscar("custodia hijos");
    expect(r?.mejor.fuente_url).toMatch(/faq-custodia$/);
  });

  it("CA25/CA35: el ítem trae fuente_url y fecha_captura ISO", async () => {
    const r = await buscar("deposito arriendo");
    expect(r?.mejor.fuente_url).toMatch(/^https:\/\//);
    expect(r?.mejor.fecha_captura).toBe("2026-12-12T12:00:00.000Z");
    expect(Object.keys(r?.mejor ?? {})).toHaveLength(9);
  });

  it("devuelve como máximo 20 candidatos y sin columnas internas", async () => {
    const c = await repo.buscar("deposito arriendo", ["deposito", "arriendo"]);
    expect(c.length).toBeLessThanOrEqual(20);
    expect(Object.keys(c[0] ?? {}).sort()).toEqual(
      ["categoria", "entidad", "fecha_captura", "fuente_url", "parecido", "pregunta", "rango", "respuesta_md", "tipo", "titulo"],
    );
  });

  it("la consulta es solo lectura: funciona con el rol compi_lectura", async () => {
    await client.exec("SET ROLE compi_lectura");
    try {
      expect((await repo.buscar("deposito", ["deposito"])).length).toBeGreaterThan(0);
    } finally {
      await client.exec("RESET ROLE");
    }
  });

  it("una consulta con caracteres de tsquery en los términos no inyecta ni falla (solo viajan tokens)", async () => {
    await expect(repo.buscar("a'b", ["a", "b"])).resolves.toBeDefined();
  });
});
