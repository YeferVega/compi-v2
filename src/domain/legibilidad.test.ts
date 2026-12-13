import { describe, expect, it } from "vitest";
import { INFLESZ_META, MAX_PALABRAS, cumpleMeta, medir, oraciones, palabras, silabas } from "@/domain/legibilidad";

const frase = (n: number) => `${Array.from({ length: n }, () => "es").join(" ")}.`;

describe("silabas", () => {
  it.each([
    ["que", 1],
    ["guía", 2],
    ["país", 2],
    ["murciélago", 4],
    ["queso", 2],
    ["guitarra", 3],
    ["y", 1],
    ["2024", 2],
    ["casa", 2],
    ["", 0],
  ])("%s tiene %i sílabas", (palabra, esperado) => {
    expect(silabas(palabra)).toBe(esperado);
  });
});

describe("palabras y oraciones", () => {
  it("cuenta palabras con tildes y cifras con decimales", () => {
    expect(palabras("Pague $1.500,50 en la Casa de Justicia")).toHaveLength(7);
  });

  it("parte en oraciones por punto, dos puntos, punto y coma y salto de línea", () => {
    expect(oraciones("Vaya a la sede. Lleve esto: la cédula; el contrato\nY nada más.")).toHaveLength(5);
  });
});

describe("medir: INFLESZ calculado a mano", () => {
  it("'La casa es azul.' → 4 palabras, 6 sílabas, 1 oración: 206,835 − 62,3 × 1,5 − 4 = 109,4", () => {
    const m = medir("La casa es azul.");
    expect(m.palabras).toBe(4);
    expect(m.oraciones).toBe(1);
    expect(m.inflesz).toBe(109.4);
    expect(m.nivel).toBe("muy fácil");
  });

  it("detecta una palabra difícil y no la marca si ya está explicada", () => {
    expect(medir("Debe radicar el escrito.").dificiles.map((d) => d.termino)).toContain("radicar");
    expect(medir("Debe radicar el escrito, es decir, entregar el escrito.").dificiles).toEqual([]);
  });
});

describe("cumpleMeta (CA59c, R12)", () => {
  it("una oración de 25 palabras cumple; de 26, no; de 16 a 25 es solo advertencia", () => {
    expect(MAX_PALABRAS).toBe(25);
    expect(cumpleMeta(medir(frase(25)))).toBe(true);
    expect(cumpleMeta(medir(frase(26)))).toBe(false);
    expect(medir(frase(16)).oracionesLargas).toHaveLength(1);
    expect(cumpleMeta(medir(frase(16)))).toBe(true);
    expect(medir(frase(15)).oracionesLargas).toHaveLength(0);
  });

  it("INFLESZ 64,9 no cumple; 65,0 sí", () => {
    expect(INFLESZ_META).toBe(65);
    expect(cumpleMeta({ inflesz: 64.9, oracionesLargas: [] })).toBe(false);
    expect(cumpleMeta({ inflesz: 65, oracionesLargas: [] })).toBe(true);
  });
});
