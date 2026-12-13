import { describe, expect, it } from "vitest";
import { AVISO_VOZ_VERSION, CLAVE_AVISO, crearAvisoVoz } from "@/components/aviso-voz";
import { AlmacenFalso } from "../../tests/almacen-falso";

describe("aviso de voz (CA51, CA52, Ley 1581)", () => {
  it("sin nada guardado no hay consentimiento", () => {
    expect(crearAvisoVoz(() => new AlmacenFalso()).haAceptado()).toBe(false);
  });

  it("aceptar guarda solo la versión del aviso, sin fecha ni identificadores", () => {
    const a = new AlmacenFalso();
    const aviso = crearAvisoVoz(() => a);
    aviso.aceptar();
    expect(a.escrituras).toEqual([{ clave: CLAVE_AVISO, valor: String(AVISO_VOZ_VERSION) }]);
    expect(aviso.haAceptado()).toBe(true);
    expect(crearAvisoVoz(() => a).haAceptado()).toBe(true);
  });

  it.each(["0", "2", "", "abc", "1 ", "true"])("el valor guardado %j no vale: se vuelve a mostrar", (valor) => {
    const a = new AlmacenFalso();
    a.setItem(CLAVE_AVISO, valor);
    expect(crearAvisoVoz(() => a).haAceptado()).toBe(false);
  });

  it("si leer lanza un error, falla cerrado (se muestra el aviso)", () => {
    const aviso = crearAvisoVoz(() => ({
      getItem: () => {
        throw new Error("bloqueado");
      },
      setItem: () => {},
    }));
    expect(aviso.haAceptado()).toBe(false);
  });

  it("si no hay almacenamiento, lo recuerda solo en memoria durante la visita", () => {
    const aviso = crearAvisoVoz(() => {
      throw new Error("sin localStorage");
    });
    expect(aviso.haAceptado()).toBe(false);
    expect(() => aviso.aceptar()).not.toThrow();
    expect(aviso.haAceptado()).toBe(true);
  });

  it("si guardar lanza un error (navegación privada), lo recuerda en memoria", () => {
    const aviso = crearAvisoVoz(() => ({
      getItem: () => null,
      setItem: () => {
        throw new Error("lleno");
      },
    }));
    aviso.aceptar();
    expect(aviso.haAceptado()).toBe(true);
  });
});
