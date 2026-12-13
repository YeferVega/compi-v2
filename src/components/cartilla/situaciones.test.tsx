import { describe, expect, it } from "vitest";
import { MATRIZ } from "@/domain/matriz";
import { clasificarSinIA } from "@/domain/clasificador-sin-ia";
import { SITUACION_DANO, SITUACIONES } from "./situaciones";

describe("situaciones del inicio", () => {
  it("CA73: cada texto cabe en lo que acepta /api/orientar (3 a 2000 caracteres)", () => {
    for (const s of [...SITUACIONES, SITUACION_DANO]) {
      expect(s.etiqueta.length).toBeGreaterThanOrEqual(3);
      expect(s.etiqueta.length).toBeLessThanOrEqual(2000);
    }
  });

  it("CA74: el texto del chip de daño sale urgente aun sin IA (modo respaldo)", () => {
    const c = clasificarSinIA(MATRIZ, SITUACION_DANO.etiqueta, "respaldo");
    expect(c).toMatchObject({ ruta_id: "violencia_familiar", urgente: true });
  });

  it("cada situación cotidiana lleva a su ruta aun sin IA", () => {
    const esperadas = ["deuda_me_deben", "arriendo_vivienda", "alimentos", "convivencia_vecinos"];
    expect(SITUACIONES.map((s) => clasificarSinIA(MATRIZ, s.etiqueta, "respaldo").ruta_id)).toEqual(esperadas);
  });

  it("cada situación tiene un pictograma distinto (un solo significado)", () => {
    const nombres = [...SITUACIONES, SITUACION_DANO].map((s) => s.pictograma);
    expect(new Set(nombres).size).toBe(nombres.length);
  });
});

describe("pictograma del ruido", () => {
  it("es una bocina (se entiende como ruido fuerte), no notas musicales, y no se confunde con 'Léamelo'", async () => {
    const { TRAZOS_PICTOGRAMA } = await import("./Pictograma");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const ruido = renderToStaticMarkup(<svg>{TRAZOS_PICTOGRAMA.ruido}</svg>);
    const escuchar = renderToStaticMarkup(<svg>{TRAZOS_PICTOGRAMA.escuchar}</svg>);
    expect(ruido).not.toContain("<circle");
    expect(ruido).toContain("<path");
    expect(ruido).not.toBe(escuchar);
  });
});

