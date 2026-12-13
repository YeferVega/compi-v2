// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AlmacenFalso } from "../../tests/almacen-falso";
import {
  CLAVE,
  NIVELES_LETRA,
  PREFERENCIAS_INICIALES,
  SCRIPT_PREFERENCIAS,
  aplicarPreferencias,
  leerPreferencias,
} from "@/components/preferencias";

beforeEach(() => {
  vi.stubGlobal("localStorage", new AlmacenFalso());
  delete document.documentElement.dataset.tema;
  delete document.documentElement.dataset.letra;
});
afterEach(() => vi.unstubAllGlobals());

describe("leerPreferencias", () => {
  it("sin nada guardado usa los valores iniciales", () => {
    expect(leerPreferencias()).toEqual(PREFERENCIAS_INICIALES);
  });

  it.each([
    [-1, 0],
    [0, 0],
    [3, 3],
    [4, 3],
  ])("limita la letra %i a %i", (guardada, esperada) => {
    localStorage.setItem(CLAVE, JSON.stringify({ tema: "oscuro", letra: guardada }));
    expect(leerPreferencias()).toEqual({ tema: "oscuro", letra: esperada });
    expect(NIVELES_LETRA).toBe(4);
  });

  it("con JSON corrupto usa los valores por defecto", () => {
    localStorage.setItem(CLAVE, "{no es json");
    expect(leerPreferencias()).toEqual(PREFERENCIAS_INICIALES);
  });

  it("ignora un tema desconocido", () => {
    localStorage.setItem(CLAVE, JSON.stringify({ tema: "rosa", letra: 1 }));
    expect(leerPreferencias()).toEqual({ tema: "sistema", letra: 1 });
  });

  it("si el almacenamiento lanza un error usa los valores por defecto", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("bloqueado");
      },
    });
    expect(leerPreferencias()).toEqual(PREFERENCIAS_INICIALES);
  });
});

describe("aplicarPreferencias", () => {
  it("pone los atributos de <html> y guarda solo tema y letra", () => {
    aplicarPreferencias({ tema: "oscuro", letra: 2 });
    expect(document.documentElement.dataset.tema).toBe("oscuro");
    expect(document.documentElement.dataset.letra).toBe("2");
    expect(JSON.parse(localStorage.getItem(CLAVE) ?? "")).toEqual({ tema: "oscuro", letra: 2 });
  });

  it("sin almacenamiento se aplica igual, sin lanzar error", () => {
    vi.stubGlobal("localStorage", {
      setItem: () => {
        throw new Error("lleno");
      },
    });
    expect(() => aplicarPreferencias({ tema: "claro", letra: 1 })).not.toThrow();
    expect(document.documentElement.dataset.letra).toBe("1");
  });
});

describe("SCRIPT_PREFERENCIAS", () => {
  it("aplica los valores guardados antes de pintar", () => {
    localStorage.setItem(CLAVE, JSON.stringify({ tema: "oscuro", letra: 9 }));
    new Function(SCRIPT_PREFERENCIAS)();
    expect(document.documentElement.dataset.tema).toBe("oscuro");
    expect(document.documentElement.dataset.letra).toBe("3");
  });
});
