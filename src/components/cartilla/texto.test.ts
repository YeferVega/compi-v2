import { describe, expect, it } from "vitest";
import * as fijo from "@/components/contenido-fijo";
import { cumpleMeta, medir } from "@/domain/legibilidad";
import { SITUACION_DANO, SITUACIONES } from "./situaciones";

/** Todas las cadenas de un valor (objetos, listas y textos). */
function cadenas(v: unknown): string[] {
  if (typeof v === "string") return [v];
  if (Array.isArray(v)) return v.flatMap(cadenas);
  if (v && typeof v === "object") return Object.values(v).flatMap(cadenas);
  return [];
}

const GRUPOS: Record<string, string[]> = {
  ...Object.fromEntries(Object.entries(fijo).map(([k, v]) => [k, cadenas(v)])),
  situaciones: [...SITUACIONES, SITUACION_DANO].map((s) => s.etiqueta),
};

// Los nombres de las opciones son títulos, no oraciones: se miden solo las oraciones.
GRUPOS.HABLA_CON_PERSONA = [fijo.HABLA_CON_PERSONA.texto, fijo.HABLA_CON_PERSONA.enRevision, ...fijo.HABLA_CON_PERSONA.opciones.map((o) => o.descripcion)];

const TUTEO = /\b(tú|tu|te|puedes|estás|cuéntalo|toca|llama|escribes|vives)\b/i;

describe("CA79: lenguaje claro", () => {
  it.each(Object.entries(GRUPOS))("%s: sin tuteo", (_n, textos) => {
    for (const t of textos) expect(t, t).not.toMatch(TUTEO);
  });

  // 'AVISO_VOZ' ya lo mide `npm run legibilidad`; aquí se miden los textos nuevos, por grupo.
  it.each(["URGENTE", "NAVEGAR_SEGURO", "CUIDADO_DATOS", "HABLA_CON_PERSONA"])("%s cumple la meta de legibilidad", (nombre) => {
    const texto = (GRUPOS[nombre] ?? []).map((t) => t.replace(/[.\s]*$/, ".")).join("\n");
    const m = medir(texto);
    expect(cumpleMeta(m), `${nombre}: INFLESZ ${m.inflesz}, oraciones largas ${JSON.stringify(m.oracionesLargas)}`).toBe(true);
  });

  it("todo texto fijo nuevo está marcado como pendiente de revisión del abogado", async () => {
    const { readFileSync } = await import("node:fs");
    const fuente = readFileSync("src/components/contenido-fijo.ts", "utf8");
    expect(fuente).toMatch(/Pendiente de revisión del abogado/);
    for (const nombre of ["URGENTE", "NAVEGAR_SEGURO", "CUIDADO_DATOS"]) {
      const antes = fuente.slice(0, fuente.indexOf(`export const ${nombre}`));
      const bloque = antes.slice(antes.lastIndexOf("/**"));
      expect(bloque, nombre).toMatch(/[Pp]endiente de revisión del abogado/);
    }
  });
});
