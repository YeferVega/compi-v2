import { describe, expect, it } from "vitest";
import { tipoDeError } from "@/server/errores";

describe("tipoDeError", () => {
  it("incluye estado, nombre y código del proveedor, nunca el mensaje", () => {
    const error = Object.assign(new Error("no puedo con 'mi pareja me pegó'"), {
      status: 403,
      code: "model_not_found",
    });
    const texto = tipoDeError(error);
    expect(texto).toBe("403 Error (model_not_found)");
    expect(texto).not.toContain("pareja");
  });

  it("descarta un código que no parece identificador (podría traer texto)", () => {
    const error = Object.assign(new Error("x"), { code: "texto con espacios de la persona" });
    expect(tipoDeError(error)).toBe("Error");
  });

  it("usa el nombre de un error común y tolera valores que no son Error", () => {
    expect(tipoDeError(new TypeError("detalle privado"))).toBe("TypeError");
    expect(tipoDeError("cadena")).toBe("error desconocido");
  });
});
