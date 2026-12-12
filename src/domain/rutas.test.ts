import { describe, expect, it } from "vitest";
import rutasJson from "@/data/rutas.json";
import { RUTA_HUMANO, RUTA_URGENTE, crearMatriz } from "@/domain/rutas";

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
