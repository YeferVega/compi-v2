import { describe, expect, it } from "vitest";
import { CONTRASTES, INICIALES, TEMAS, variablesDeLectura } from "./lectura";

describe("ajustes de lectura", () => {
  it("por defecto el tema sigue al teléfono (Automático)", () => {
    expect(INICIALES.tema).toBe("Claro");
    expect(TEMAS).toEqual(["Claro", "Oscuro", "Automático"]);
    expect(INICIALES.contraste).toBe("no");
    expect(CONTRASTES.map((c) => c.valor)).toEqual(["no", "negro-blanco", "amarillo-negro", "blanco-negro"]);
    expect(CONTRASTES.map((c) => c.nombre)).toEqual(["Normal", "Negro sobre blanco", "Amarillo sobre negro", "Blanco sobre negro"]);
  });

  it("al 100 % deja los tamaños base, que ya escalan con la letra del teléfono (rem)", () => {
    const v = variablesDeLectura(INICIALES);
    expect(v["--text-cuerpo"]).toBe("min(1.1875rem, 36px)");
    expect(v["--text-titulo"]).toBe("min(1.875rem, 56px)");
  });

  it("A+ se suma a la letra del teléfono, con un tope para que no estorbe", () => {
    const v = variablesDeLectura({ ...INICIALES, letra: 160 });
    expect(v["--text-cuerpo"]).toBe("min(1.9rem, 36px)");
    expect(v["--text-titulo"]).toBe("min(3rem, 56px)");
  });

  it("el brillo pasa como fracción", () => {
    expect(variablesDeLectura({ ...INICIALES, brillo: 70 })["--brillo"]).toBe(0.7);
  });
});
