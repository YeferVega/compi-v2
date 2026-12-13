import { describe, expect, it } from "vitest";
import plantillasJson from "@/data/plantillas.json";
import { cumpleMeta, medir } from "./legibilidad";
import { armarDocumento, crearCatalogo, type Plantilla } from "./plantillas";

const base = {
  id: "p",
  titulo: "P",
  para_que: "Sirve para algo.",
  validada: false,
  campos: [
    { id: "a", etiqueta: "A", ayuda: "Ayuda A.", tipo: "texto", obligatorio: true },
    { id: "b", etiqueta: "B", ayuda: "Ayuda B.", tipo: "texto", obligatorio: false },
  ],
  cuerpo: "Hola {{a}}\nOpcional: {{b}}\nFin",
};

function plantilla(cambios: Record<string, unknown> = {}): Plantilla {
  const c = crearCatalogo([{ ...base, ...cambios }]);
  if (!c.ok) throw new Error(JSON.stringify(c.errores));
  return c.plantillas[0]!;
}

describe("crearCatalogo (criterio 1)", () => {
  it("carga las 3 plantillas, todas sin validar", () => {
    const c = crearCatalogo(plantillasJson);
    expect(c.ok).toBe(true);
    if (!c.ok) return;
    expect(c.plantillas.map((p) => p.id).sort()).toEqual(["derecho_peticion", "reclamo_garantia", "solicitud_conciliacion"]);
    expect(c.plantillas.every((p) => p.validada === false)).toBe(true);
  });

  it("falla con el id y el campo si el cuerpo usa un marcador sin campo", () => {
    const c = crearCatalogo([{ ...base, cuerpo: "{{a}} {{b}} {{x}}" }]);
    expect(c.ok).toBe(false);
    if (c.ok) return;
    expect(c.errores.join("\n")).toContain("p");
    expect(c.errores.join("\n")).toContain("{{x}}");
  });

  it("falla con el id y el campo si un campo no se usa en el cuerpo", () => {
    const c = crearCatalogo([{ ...base, cuerpo: "{{a}}" }]);
    expect(c.ok).toBe(false);
    if (c.ok) return;
    expect(c.errores.join("\n")).toMatch(/p.*b/s);
  });

  it("falla si la forma no cumple el esquema o un id se repite", () => {
    expect(crearCatalogo([{ id: "x" }]).ok).toBe(false);
    expect(crearCatalogo([base, base]).ok).toBe(false);
    expect(crearCatalogo("no").ok).toBe(false);
  });
});

describe("armarDocumento (criterio 2)", () => {
  it("reemplaza los marcadores y no agrega texto propio", () => {
    const r = armarDocumento(plantilla(), { a: " Ana ", b: "algo" });
    expect(r).toEqual({ ok: true, texto: "Hola Ana\nOpcional: algo\nFin" });
  });

  it("omite la línea de un campo opcional vacío", () => {
    const r = armarDocumento(plantilla(), { a: "Ana", b: "  " });
    expect(r).toEqual({ ok: true, texto: "Hola Ana\nFin" });
  });

  it("al omitir una línea opcional no deja dos líneas en blanco seguidas", () => {
    const p = plantilla({ cuerpo: "Hola {{a}}\n\nOpcional: {{b}}\n\nFin" });
    expect(armarDocumento(p, { a: "Ana" })).toEqual({ ok: true, texto: "Hola Ana\n\nFin" });
  });

  it("si falta un obligatorio devuelve cuáles y no arma nada", () => {
    expect(armarDocumento(plantilla(), { b: "x" })).toEqual({ ok: false, faltan: ["a"] });
    expect(armarDocumento(plantilla(), { a: "   " })).toEqual({ ok: false, faltan: ["a"] });
  });

  it("escribe la fecha en palabras, sin reloj", () => {
    const p = plantilla({
      campos: [{ id: "f", etiqueta: "F", ayuda: "Ayuda.", tipo: "fecha", obligatorio: true }],
      cuerpo: "Fecha {{f}}",
    });
    expect(armarDocumento(p, { f: "2026-12-03" })).toEqual({ ok: true, texto: "Fecha 3 de diciembre de 2026" });
  });

  it("es pura: mismos valores, mismo texto, y no cambia los valores", () => {
    const valores = { a: "Ana" };
    const copia = { ...valores };
    expect(armarDocumento(plantilla(), valores)).toEqual(armarDocumento(plantilla(), valores));
    expect(valores).toEqual(copia);
  });

  it("no interpreta marcadores que escribió la persona", () => {
    const r = armarDocumento(plantilla(), { a: "{{b}}", b: "SECRETO" });
    expect(r).toEqual({ ok: true, texto: "Hola {{b}}\nOpcional: SECRETO\nFin" });
  });

  it("las plantillas reales se arman completas, sin marcadores sueltos", () => {
    const c = crearCatalogo(plantillasJson);
    if (!c.ok) throw new Error("catálogo");
    for (const p of c.plantillas) {
      const valores = Object.fromEntries(p.campos.map((f) => [f.id, `V-${f.id}`]));
      const r = armarDocumento(p, { ...valores, fecha: "2026-01-15" });
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.texto).not.toMatch(/\{\{/);
    }
  });
});

describe("legibilidad de las plantillas (criterio 8)", () => {
  const c = crearCatalogo(plantillasJson);
  const plantillas = c.ok ? c.plantillas : [];
  it.each(plantillas.map((p) => [p.id, p] as const))("%s cumple la meta", (_id, p) => {
    const textos = [p.para_que, ...p.campos.flatMap((f) => [f.etiqueta, f.ayuda])].map((t) => t.replace(/[.\s]*$/, "."));
    const m = medir(textos.join("\n"));
    expect(cumpleMeta(m), `INFLESZ ${m.inflesz}`).toBe(true);
  });
});
