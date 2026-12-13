import { describe, expect, it } from "vitest";
import { MATRIZ } from "@/domain/matriz";
import { textoParaLeer } from "@/domain/voz";

function ruta(id: string) {
  const r = MATRIZ.porId(id);
  if (!r) throw new Error(`falta ${id}`);
  return r;
}

describe("textoParaLeer", () => {
  it("sigue el orden de la tarjeta: Ve a, Qué llevar, Antes de demandar, Por qué, Habla con una persona", () => {
    const r = ruta("arriendo_vivienda");
    const texto = textoParaLeer(r);
    const posiciones = [
      texto.indexOf(r.autoridad),
      texto.indexOf((r.pasos[0] ?? "§").replace(/[.\s]+$/, "")),
      texto.indexOf(r.conciliacion_texto),
      texto.indexOf(r.por_que),
      texto.indexOf("Si tiene dudas, hable con una persona"),
    ];
    expect(posiciones, texto).not.toContain(-1);
    expect(posiciones.every((p) => p >= 0)).toBe(true);
    expect([...posiciones].sort((a, b) => a - b)).toEqual(posiciones);
  });

  it("empieza por la autoridad de la ruta (R1: el contenido sale de la matriz)", () => {
    const r = ruta("arriendo_vivienda");
    expect(textoParaLeer(r)).toMatch(new RegExp(`^Vaya a: ${r.autoridad.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
  });

  it("nombra las normas y los documentos de la ruta", () => {
    const r = ruta("arriendo_vivienda");
    const texto = textoParaLeer(r);
    for (const n of r.normas) expect(texto).toContain(n.cita);
    for (const d of r.documentos) expect(texto).toContain(d);
  });

  it("no lee las URL de las normas", () => {
    expect(textoParaLeer(ruta("arriendo_vivienda"))).not.toMatch(/https?:\/\//);
  });

  it("omite 'Antes de demandar' si la ruta no tiene texto de conciliación", () => {
    const r = { ...ruta("arriendo_vivienda"), conciliacion_texto: "" };
    expect(textoParaLeer(r)).not.toContain("Antes de demandar");
  });

  it("con mensaje_empatico, el texto empieza por esa frase y luego sigue como hoy", () => {
    const base = ruta("arriendo_vivienda");
    const frase = "Le creemos. Usted no tiene la culpa.";
    const texto = textoParaLeer({ ...base, mensaje_empatico: frase });
    expect(texto.startsWith(`${frase}\n`)).toBe(true);
    expect(texto.slice(frase.length + 1)).toBe(textoParaLeer(base));
  });

  it("sin mensaje_empatico, el texto es el de siempre", () => {
    expect(textoParaLeer(ruta("arriendo_vivienda")).startsWith("Vaya a: ")).toBe(true);
  });
});
