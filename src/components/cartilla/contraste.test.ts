import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** CA78: contraste WCAG de los pares texto/fondo de cada tema, leído de `globals.css`. */
const CSS = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");

function bloque(abre: string): Record<string, string> {
  const i = CSS.indexOf(abre);
  if (i < 0) throw new Error(`No hay bloque ${abre}`);
  const cuerpo = CSS.slice(CSS.indexOf("{", i) + 1, CSS.indexOf("}", i));
  return Object.fromEntries([...cuerpo.matchAll(/(--color-[a-z-]+):\s*(#[0-9a-fA-F]{3,6}|black|white)\s*;/g)].map((m) => [m[1]!, m[2]!]));
}

function luminancia(color: string): number {
  const hex = color === "black" ? "#000000" : color === "white" ? "#ffffff" : color;
  const n = parseInt(hex.slice(1), 16);
  const canal = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal((n >> 16) & 255) + 0.7152 * canal((n >> 8) & 255) + 0.0722 * canal(n & 255);
}
const razon = (a: string, b: string) => {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};

const base = bloque("@theme {");
const oscuro = bloque('.compi[data-tema="Oscuro"]');
const contraste = bloque('.compi[data-contraste="true"] {');
const contrasteOscuro = bloque('.compi[data-contraste="true"][data-tema="Oscuro"]');

const TEMAS: Record<string, Record<string, string>> = {
  claro: base,
  oscuro: { ...base, ...oscuro },
  "alto contraste": { ...base, ...contraste },
  "oscuro con alto contraste": { ...base, ...oscuro, ...contraste, ...contrasteOscuro },
};

describe.each(Object.entries(TEMAS))("contraste del tema %s (CA78)", (_nombre, t) => {
  const c = (n: string) => t[`--color-${n}`]!;

  it("el texto sobre el fondo tiene al menos 4,5:1", () => {
    expect(razon(c("tinta"), c("papel"))).toBeGreaterThanOrEqual(4.5);
    expect(razon(c("suave"), c("papel"))).toBeGreaterThanOrEqual(4.5);
    expect(razon(c("cobalto"), c("papel"))).toBeGreaterThanOrEqual(4.5);
    expect(razon(c("papel"), c("cobalto"))).toBeGreaterThanOrEqual(4.5); // texto del botón principal
    expect(razon(c("tinta"), c("resalta"))).toBeGreaterThanOrEqual(4.5); // palabra resaltada
    expect(razon(c("tinta"), c("renglon"))).toBeGreaterThanOrEqual(4.5); // texto sobre los renglones
  });

  it("la franja, el botón del 123 y el foco se distinguen (texto 4,5:1; bordes y foco 3:1)", () => {
    expect(razon("white", "#1f4fd1")).toBeGreaterThanOrEqual(4.5);
    expect(razon("white", c("alerta"))).toBeGreaterThanOrEqual(4.5);
    expect(razon(c("cobalto"), c("papel"))).toBeGreaterThanOrEqual(3); // foco
    expect(razon(c("tinta"), c("papel"))).toBeGreaterThanOrEqual(3); // bordes
    expect(razon("#f6c343", "#1f4fd1")).toBeGreaterThanOrEqual(3); // foco sobre la franja
  });
});
