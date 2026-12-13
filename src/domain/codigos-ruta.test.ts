import { describe, expect, it } from "vitest";
import rutasJson from "@/data/rutas.json";
import { CODIGOS_RUTA, codigoDeRuta, rutaDeCodigo, rutaDeEnlace, todosLosCodigos } from "./codigos-ruta";

const IDS = rutasJson.map((r) => r.id);
const PALABRAS_PROHIBIDAS = ["violencia", "familia", "delito", "denuncia", "alimentos"];

describe("códigos de ruta (enlace fijo)", () => {
  it("cada ruta de la matriz tiene código y la tabla no trae rutas que no existen", () => {
    expect(Object.keys(CODIGOS_RUTA).sort()).toEqual([...IDS].sort());
  });

  it("cada código es único, de 2 a 4 caracteres en minúscula y números", () => {
    const codigos = Object.values(CODIGOS_RUTA);
    expect(new Set(codigos).size).toBe(codigos.length);
    for (const c of codigos) expect(c).toMatch(/^[a-z0-9]{2,4}$/);
  });

  it("el mapeo es biyectivo", () => {
    for (const id of IDS) expect(rutaDeCodigo(codigoDeRuta(id) ?? "")).toBe(id);
    for (const c of todosLosCodigos()) expect(codigoDeRuta(rutaDeCodigo(c) ?? "")).toBe(c);
  });

  it("ni el código ni la URL contienen palabras del problema ni partes del id", () => {
    for (const id of IDS) {
      const codigo = codigoDeRuta(id) ?? "";
      const url = rutaDeEnlace(codigo);
      for (const p of PALABRAS_PROHIBIDAS) expect(url).not.toContain(p);
      for (const parte of id.split("_")) expect(url).not.toContain(parte);
      expect(id).not.toContain(codigo);
    }
  });

  it("un código o id desconocido da undefined, incluidos nombres heredados de Object", () => {
    expect(rutaDeCodigo("zzz")).toBeUndefined();
    expect(rutaDeCodigo("")).toBeUndefined();
    expect(codigoDeRuta("no_existe")).toBeUndefined();
    expect(codigoDeRuta("constructor")).toBeUndefined();
    expect(rutaDeCodigo("constructor")).toBeUndefined();
  });

  it("el enlace relativo es /r/<código>", () => {
    expect(rutaDeEnlace("h7k")).toBe("/r/h7k");
  });
});
