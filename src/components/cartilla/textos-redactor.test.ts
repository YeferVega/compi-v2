import { describe, expect, it } from "vitest";
import { nombreArchivo, TEXTOS_REDACTOR } from "./textos-redactor";

describe("textos del redactor: no delatan el tema (R6)", () => {
  it("el archivo descargado tiene un nombre neutro, sin el tipo de documento", () => {
    expect(nombreArchivo()).toBe("documento.txt");
  });

  it("el aviso de privacidad no promete que nada queda en el teléfono", () => {
    expect(TEXTOS_REDACTOR.privacidad).toMatch(/no se env[ií]a/i);
    expect(TEXTOS_REDACTOR.privacidad).toMatch(/copia|descarga/i);
  });
});
