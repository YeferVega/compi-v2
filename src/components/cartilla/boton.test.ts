import { describe, expect, it } from "vitest";
import { claseBoton, type Tamano, type Variante } from "./boton";

const VARIANTES: Variante[] = ["principal", "contorno", "enlace", "opcion", "emergencia", "franja"];
const TAMANOS: Tamano[] = ["principal", "secundario", "opcion", "chip", "enlace", "emergencia", "franja"];

describe("claseBoton (CA78: objetivos táctiles y sin clases en choque)", () => {
  it.each(VARIANTES.flatMap((v) => TAMANOS.map((t) => [v, t] as const)))(
    "%s/%s: una sola clase de ancho, relleno horizontal, peso, hueco y alineación",
    (variante, tamano) => {
      const clases = claseBoton({ variante, tamano }).split(" ");
      for (const grupo of [/^w-/, /^px-/, /^font-/, /^gap-/, /^justify-/, /^min-h-/]) {
        expect(clases.filter((c) => grupo.test(c)), `${grupo}`).toHaveLength(1);
      }
    },
  );

  it("todo botón mide al menos 48 px de alto (min-h-12 o más)", () => {
    for (const v of VARIANTES) {
      for (const t of TAMANOS) {
        const minimo = claseBoton({ variante: v, tamano: t }).match(/min-h-(\d+|\[(\d+)px\])/);
        const px = minimo?.[2] ? Number(minimo[2]) : Number(minimo?.[1]) * 4;
        expect(px).toBeGreaterThanOrEqual(48);
      }
    }
  });

  it("la franja de salida no ocupa todo el ancho y el 123 va alineado al inicio", () => {
    expect(claseBoton({ variante: "franja" })).toContain("w-auto");
    expect(claseBoton({ variante: "emergencia" })).toContain("justify-start");
    expect(claseBoton({ variante: "emergencia" })).toContain("bg-destructive");
  });
});
