import { describe, expect, it, vi } from "vitest";
import { crearDetectorShift, registrarAlSalir, salirRapido, SITIO_NEUTRO } from "./salir";

const entornoFalso = () => ({ cubrir: vi.fn(), reemplazar: vi.fn() });

describe("salirRapido", () => {
  it("tapa la pantalla, ejecuta lo registrado (callar, borrar) y reemplaza la página", () => {
    const entorno = entornoFalso();
    const orden: string[] = [];
    entorno.cubrir.mockImplementation(() => orden.push("cubrir"));
    entorno.reemplazar.mockImplementation(() => orden.push("reemplazar"));
    const quitar = registrarAlSalir(() => orden.push("callar"));

    salirRapido(entorno);

    expect(orden).toEqual(["cubrir", "callar", "reemplazar"]);
    expect(entorno.reemplazar).toHaveBeenCalledWith(SITIO_NEUTRO);
    quitar();
  });

  it("si algo registrado falla, igual sale", () => {
    const entorno = entornoFalso();
    const quitar = registrarAlSalir(() => {
      throw new Error("falló");
    });
    salirRapido(entorno);
    expect(entorno.reemplazar).toHaveBeenCalled();
    quitar();
  });

  it("lo que se quita del registro ya no se ejecuta", () => {
    const borrar = vi.fn();
    registrarAlSalir(borrar)();
    salirRapido(entornoFalso());
    expect(borrar).not.toHaveBeenCalled();
  });
});

describe("crearDetectorShift (Shift 3 veces en 5 segundos)", () => {
  it("se activa con la tercera pulsación dentro de 5 segundos", () => {
    const detectar = crearDetectorShift();
    expect(detectar("Shift", 0)).toBe(false);
    expect(detectar("Shift", 1_000)).toBe(false);
    expect(detectar("Shift", 4_000)).toBe(true);
  });

  it("mantener Shift presionado (teclas repetidas) no cuenta: escribir mayúsculas no saca a la persona", () => {
    const detectar = crearDetectorShift();
    expect(detectar("Shift", 0)).toBe(false);
    expect(detectar("Shift", 30, true)).toBe(false);
    expect(detectar("Shift", 60, true)).toBe(false);
    expect(detectar("Shift", 90, true)).toBe(false);
  });

  it("no se activa si las pulsaciones se separan más de 5 segundos", () => {
    const detectar = crearDetectorShift();
    detectar("Shift", 0);
    detectar("Shift", 1_000);
    expect(detectar("Shift", 6_500)).toBe(false);
  });

  it("ignora otras teclas", () => {
    const detectar = crearDetectorShift();
    detectar("Shift", 0);
    detectar("a", 100);
    detectar("Shift", 200);
    expect(detectar("Enter", 300)).toBe(false);
  });

  it("CA71: 3 pulsaciones en exactamente 5000 ms salen; en 5001 ms no", () => {
    const justo = crearDetectorShift();
    justo("Shift", 0);
    justo("Shift", 2_500);
    expect(justo("Shift", 5_000)).toBe(true);

    const tarde = crearDetectorShift();
    tarde("Shift", 0);
    tarde("Shift", 2_500);
    expect(tarde("Shift", 5_001)).toBe(false);
  });

  it("CA71: después de salir, el conteo empieza de cero", () => {
    const detectar = crearDetectorShift();
    detectar("Shift", 0);
    detectar("Shift", 100);
    expect(detectar("Shift", 200)).toBe(true);
    expect(detectar("Shift", 300)).toBe(false);
    expect(detectar("Shift", 400)).toBe(false);
    expect(detectar("Shift", 500)).toBe(true);
  });
});
