import { describe, expect, it } from "vitest";
import { MATRIZ } from "@/domain/matriz";
import { cumpleMeta, medir } from "@/domain/legibilidad";

const oracion = (x: string) => x.replace(/[.\s]*$/, ".");

describe("R12: lenguaje claro en la matriz de rutas", () => {
  it.each(MATRIZ.rutas.map((r) => [r.id, r] as const))("%s cumple INFLESZ ≥ 65 y oraciones ≤ 25 palabras", (_id, r) => {
    const texto = [
      r.autoridad,
      r.costo,
      r.por_que,
      r.conciliacion_texto,
      ...[...r.pasos, ...r.documentos, ...r.alternativas, ...r.explicacion].map(oracion),
    ]
      .filter(Boolean)
      .join("\n");
    const m = medir(texto);
    expect(cumpleMeta(m), `INFLESZ ${m.inflesz}; largas: ${JSON.stringify(m.oracionesLargas)}`).toBe(true);
  });
});
