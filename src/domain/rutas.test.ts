import { describe, expect, it } from "vitest";
import rutasJson from "@/data/rutas.json";
import { RUTA_HUMANO, RUTA_URGENTE, RutaSchema, crearMatriz } from "@/domain/rutas";
import { ETIQUETA_PUERTA, PUERTAS_PRINCIPALES } from "@/domain/puertas";

function rutaMinima(id: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    problema: "Problema",
    frases_tipicas: ["frase"],
    autoridad: "Autoridad",
    por_que: "Porque sí",
    conciliacion_previa: "no_aplica",
    pasos: ["Paso 1"],
    ...extra,
  };
}

const obligatorias = [rutaMinima(RUTA_HUMANO), rutaMinima(RUTA_URGENTE, { urgente: true })];

describe("crearMatriz", () => {
  it("acepta la matriz real de src/data/rutas.json", () => {
    const matriz = crearMatriz(rutasJson);
    expect(matriz.rutas.length).toBeGreaterThanOrEqual(2);
    expect(matriz.humano().id).toBe(RUTA_HUMANO);
    expect(matriz.urgente().id).toBe(RUTA_URGENTE);
  });

  it("busca rutas por id y devuelve undefined si no existe", () => {
    const matriz = crearMatriz([...obligatorias, rutaMinima("arriendo_vivienda")]);
    expect(matriz.porId("arriendo_vivienda")?.id).toBe("arriendo_vivienda");
    expect(matriz.porId("no_existe")).toBeUndefined();
  });

  it("aplica valores por defecto (costo, validado, listas vacías)", () => {
    const ruta = crearMatriz(obligatorias).humano();
    expect(ruta.costo).toBe("Gratis");
    expect(ruta.validado).toBe(false);
    expect(ruta.normas).toEqual([]);
    expect(ruta.palabras_clave).toEqual([]);
  });

  it("rechaza ids duplicados", () => {
    expect(() => crearMatriz([...obligatorias, rutaMinima("alimentos"), rutaMinima("alimentos")])).toThrow(
      /duplicad.*alimentos/i,
    );
  });

  it.each([RUTA_HUMANO, RUTA_URGENTE])("exige la ruta obligatoria %s", (falta) => {
    const sinUna = obligatorias.filter((r) => r.id !== falta);
    expect(() => crearMatriz(sinUna)).toThrow(new RegExp(falta));
  });

  it("señala el campo inválido", () => {
    const mala = rutaMinima("mala", { conciliacion_previa: "quizas" });
    expect(() => crearMatriz([...obligatorias, mala])).toThrow(/conciliacion_previa/);
  });

  it("rechaza ids con mayúsculas o espacios", () => {
    expect(() => crearMatriz([...obligatorias, rutaMinima("Con Espacio")])).toThrow(/id/);
  });

  it("rechaza tipos de sitio desconocidos", () => {
    const mala = rutaMinima("con_sitio", { sitios: ["notaria_magica"] });
    expect(() => crearMatriz([...obligatorias, mala])).toThrow(/sitios/);
  });

  it("idsElegibles excluye la ruta de derivación", () => {
    const matriz = crearMatriz([...obligatorias, rutaMinima("alimentos")]);
    expect(matriz.idsElegibles).toEqual([RUTA_URGENTE, "alimentos"]);
  });
});

describe("Puertas (las 6 autoridades principales a las que se puede acudir)", () => {
  const matriz = crearMatriz(rutasJson);

  it("cada ruta real dice a qué puerta lleva; sin dato, la puerta es 'otra'", () => {
    for (const r of matriz.rutas) expect(r.puerta, r.id).toBeDefined();
    expect(crearMatriz([...obligatorias]).porId(RUTA_HUMANO)?.puerta).toBe("otra");
  });

  it("entre puerta principal y alternativas, la matriz cubre las 6 puertas principales", () => {
    const cubiertas = new Set(matriz.rutas.flatMap((r) => [r.puerta, ...r.puertas_alternativas]));
    for (const p of PUERTAS_PRINCIPALES) expect(cubiertas.has(p), p).toBe(true);
  });

  it("cada puerta tiene un nombre en lenguaje claro", () => {
    for (const p of PUERTAS_PRINCIPALES) expect(ETIQUETA_PUERTA[p].length).toBeGreaterThan(3);
  });

  it("rechaza una puerta desconocida y una fecha de revisión mal escrita", () => {
    expect(() => crearMatriz([...obligatorias, rutaMinima("x", { puerta: "notaria" })])).toThrow(/puerta/);
    expect(() => crearMatriz([...obligatorias, rutaMinima("y", { fecha_revision: "13/12/2026" })])).toThrow(/fecha_revision/);
  });

  it("acepta frase empática, fecha de revisión y fuentes", () => {
    const m = crearMatriz([
      ...obligatorias,
      rutaMinima("z", {
        mensaje_empatico: "Gracias por contarnos.",
        fecha_revision: "2026-12-13",
        fuentes: [{ nombre: "SIDN", url: "https://sidn.ramajudicial.gov.co", consultada: "2026-12-13" }],
      }),
    ]);
    expect(m.porId("z")).toMatchObject({ mensaje_empatico: "Gracias por contarnos.", fecha_revision: "2026-12-13" });
  });
});

describe("¿Por qué este camino? (explicación fija por ruta, nunca de la IA)", () => {
  const matriz = crearMatriz(rutasJson);

  it("cada ruta real trae una explicación de 3 a 5 frases", () => {
    for (const r of matriz.rutas) {
      expect(r.explicacion.length, r.id).toBeGreaterThanOrEqual(3);
      expect(r.explicacion.length, r.id).toBeLessThanOrEqual(5);
    }
  });

  it("la explicación no trae enlaces ni números de normas nuevos (la norma sale de 'normas')", () => {
    for (const r of matriz.rutas) {
      for (const frase of r.explicacion) {
        expect(frase, r.id).not.toMatch(/https?:|ley \d|decreto \d|art[íi]culo \d/i);
      }
    }
  });

  it("sin explicación, la ruta queda con lista vacía", () => {
    const [primera] = rutasJson as unknown[];
    const sin = { ...(primera as Record<string, unknown>), explicacion: undefined };
    expect(RutaSchema.parse(sin).explicacion).toEqual([]);
  });
});
