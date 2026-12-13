import { describe, expect, it } from "vitest";
import { aItemPublico, elegir, prepararConsulta, type Candidato } from "@/domain/faq/match";

function cand(n: number, cambios: Partial<Candidato> = {}): Candidato {
  return {
    fuente_url: `https://www.minjusticia.gov.co/legalapp/${n}`,
    tipo: "tramite",
    titulo: `Titulo ${n}`,
    pregunta: null,
    respuesta_md: "Texto",
    entidad: "Ministerio de Justicia",
    categoria: null,
    fecha_captura: new Date("2026-12-12T12:00:00Z"),
    rango: 0.5,
    parecido: 0.8,
    ...cambios,
  };
}

describe("prepararConsulta", () => {
  it("CA33: ignora mayúsculas y tildes", () => {
    expect(prepararConsulta("DEPÓSITO de Arriendo")).toEqual(prepararConsulta("deposito de arriendo"));
  });
  it("deja solo tokens [a-z0-9]{2,}", () => {
    expect(prepararConsulta("¡Hola, ñandú! a b 12").terminos).toEqual(["hola", "nandu", "12"]);
  });
  it("sin tokens útiles → sin términos", () => {
    expect(prepararConsulta("!!").terminos).toEqual([]);
    expect(prepararConsulta("   ").terminos).toEqual([]);
  });
  it("máximo 12 tokens", () => {
    expect(prepararConsulta("aa bb cc dd ee ff gg hh ii jj kk ll mm nn").terminos).toHaveLength(12);
  });
  it("el texto normalizado conserva la frase para la similitud", () => {
    expect(prepararConsulta("  Depósito   de ARRIENDO ").texto).toBe("deposito de arriendo");
  });
});

describe("elegir", () => {
  it("CA24: sin candidatos → null", () => {
    expect(elegir([], 0.35)).toBeNull();
  });
  it("por debajo del umbral → null; justo en el umbral → coincide", () => {
    const c = cand(1, { tipo: "faq", rango: 0, parecido: 0.35 / 0.6 });
    expect(elegir([c], 0.35 + 1e-4)).toBeNull();
    expect(elegir([c], 0.35)?.mejor.fuente_url).toBe(c.fuente_url);
  });
  it("CA34: trámite y glosario con el mismo parecido → trámite es mejor, glosario alternativa", () => {
    const g = cand(1, { tipo: "glosario" });
    const t = cand(2, { tipo: "tramite" });
    const r = elegir([g, t], 0.1);
    expect(r?.mejor.tipo).toBe("tramite");
    expect(r?.alternativas.map((a) => a.tipo)).toEqual(["glosario"]);
  });
  it("CA35: máximo 3 alternativas y mejor no se repite", () => {
    const r = elegir([1, 2, 3, 4, 5, 6].map((n) => cand(n, { parecido: 0.9 - n / 100 })), 0.1);
    expect(r?.alternativas).toHaveLength(3);
    const urls = [r?.mejor, ...(r?.alternativas ?? [])].map((i) => i?.fuente_url);
    expect(new Set(urls).size).toBe(4);
  });
  it("menos de 4 candidatos → alternativas pueden ser 0", () => {
    expect(elegir([cand(1)], 0.1)?.alternativas).toEqual([]);
  });
  it("solo entran a alternativas los que superan el umbral", () => {
    const r = elegir([cand(1), cand(2, { parecido: 0.01, rango: 0 })], 0.35);
    expect(r?.alternativas).toEqual([]);
  });
  it("empate exacto → prioridad de tipo y luego fuente_url ascendente (determinista)", () => {
    const a = cand(2, { tipo: "faq" });
    const b = cand(1, { tipo: "faq" });
    expect(elegir([a, b], 0.1)?.mejor.fuente_url).toBe(b.fuente_url);
    expect(elegir([b, a], 0.1)?.mejor.fuente_url).toBe(b.fuente_url);
  });
  it("el puntaje se redondea a 6 decimales antes de desempatar", () => {
    const a = cand(2, { parecido: 0.8 });
    const b = cand(1, { parecido: 0.8 + 1e-9 });
    expect(elegir([a, b], 0.1)?.mejor.fuente_url).toBe(b.fuente_url);
    const c = cand(3, { parecido: 0.8 });
    expect(elegir([c, a], 0.1)?.mejor.fuente_url).toBe(a.fuente_url);
  });
  it("el factor de tipo pesa: minuta 0.9, glosario 0.75", () => {
    const r = elegir([cand(1, { tipo: "glosario" }), cand(2, { tipo: "minuta" }), cand(3, { tipo: "faq" })], 0.1);
    expect([r?.mejor.tipo, ...(r?.alternativas.map((a) => a.tipo) ?? [])]).toEqual(["faq", "minuta", "glosario"]);
  });
});

describe("aItemPublico (CA25, CA35)", () => {
  it("expone solo la lista blanca, con fecha ISO 8601 y puntaje", () => {
    const sucio = { ...cand(1), id: 7, hash: "h", fuente: "legalapp", tsv: "x" } as Candidato;
    const item = aItemPublico(sucio, 0.123456789);
    expect(Object.keys(item).sort()).toEqual(
      ["categoria", "entidad", "fecha_captura", "fuente_url", "pregunta", "puntaje", "respuesta_md", "tipo", "titulo"].sort(),
    );
    expect(item.fecha_captura).toBe("2026-12-12T12:00:00.000Z");
    expect(item.puntaje).toBe(0.123457);
  });
  it("acepta fecha como texto (neon-http) y la normaliza a ISO", () => {
    const item = aItemPublico(cand(1, { fecha_captura: "2026-12-12 12:00:00+00" }), 0.5);
    expect(item.fecha_captura).toBe("2026-12-12T12:00:00.000Z");
  });
  it("elegir devuelve ítems públicos", () => {
    const r = elegir([{ ...cand(1), hash: "h" } as Candidato], 0.1);
    expect(r && "hash" in r.mejor).toBe(false);
    expect(r && Object.keys(r.mejor)).toHaveLength(9);
  });
});
