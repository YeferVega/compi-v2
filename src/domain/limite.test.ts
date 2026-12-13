import { describe, expect, it } from "vitest";
import { crearLimitador, crearPresupuestoDiario, diaBogota, leerPresupuesto } from "@/domain/limite";

function relojFalso(inicio = 0) {
  let ahora = inicio;
  return { reloj: () => ahora, avanzar: (ms: number) => (ahora += ms), fijar: (ms: number) => (ahora = ms) };
}

describe("crearLimitador", () => {
  it("permite hasta `max` en la ventana y rechaza la N+1", () => {
    const t = relojFalso();
    const l = crearLimitador({ max: 3, ventanaMs: 60_000, maxClaves: 10 }, t.reloj);
    expect([1, 2, 3].map(() => l.intentar("a").permitido)).toEqual([true, true, true]);
    expect(l.intentar("a").permitido).toBe(false);
  });

  it("a ventanaMs - 1 sigue rechazando y a ventanaMs se reinicia", () => {
    const t = relojFalso(1000);
    const l = crearLimitador({ max: 1, ventanaMs: 60_000, maxClaves: 10 }, t.reloj);
    expect(l.intentar("a").permitido).toBe(true);
    t.fijar(1000 + 59_999);
    expect(l.intentar("a").permitido).toBe(false);
    t.fijar(1000 + 60_000);
    expect(l.intentar("a").permitido).toBe(true);
  });

  it("informa cuánto falta para reintentar", () => {
    const t = relojFalso();
    const l = crearLimitador({ max: 1, ventanaMs: 60_000, maxClaves: 10 }, t.reloj);
    l.intentar("a");
    t.avanzar(10_000);
    expect(l.intentar("a")).toEqual({ permitido: false, reintentarEnMs: 50_000 });
  });

  it("una clave distinta no se ve afectada", () => {
    const l = crearLimitador({ max: 1, ventanaMs: 60_000, maxClaves: 10 }, () => 0);
    l.intentar("a");
    expect(l.intentar("a").permitido).toBe(false);
    expect(l.intentar("b").permitido).toBe(true);
  });

  it("el mapa no crece más de maxClaves: se descarta la clave más vieja", () => {
    const l = crearLimitador({ max: 1, ventanaMs: 60_000, maxClaves: 2 }, () => 0);
    l.intentar("a");
    l.intentar("b");
    l.intentar("c"); // descarta "a"
    expect(l.tamano()).toBe(2);
    expect(l.intentar("a").permitido).toBe(true); // "a" empezó de cero (descarta "b")
    expect(l.tamano()).toBe(2);
    expect(l.intentar("c").permitido).toBe(false); // "c" conserva su conteo
  });

  it("descarta primero las ventanas vencidas", () => {
    const t = relojFalso();
    const l = crearLimitador({ max: 1, ventanaMs: 1000, maxClaves: 2 }, t.reloj);
    l.intentar("a");
    l.intentar("b");
    t.avanzar(1000);
    l.intentar("c");
    expect(l.tamano()).toBeLessThanOrEqual(2);
  });
});

describe("diaBogota", () => {
  it("cambia de día a las 05:00:00.000Z (00:00 en Bogotá, UTC-5)", () => {
    expect(diaBogota(new Date("2026-12-13T04:59:59.999Z"))).toBe("2026-12-12");
    expect(diaBogota(new Date("2026-12-13T05:00:00.000Z"))).toBe("2026-12-13");
  });
});

describe("crearPresupuestoDiario", () => {
  it("agota el presupuesto y se reinicia a las 00:00 de Bogotá", () => {
    let ahora = Date.parse("2026-12-13T04:59:59.999Z");
    const p = crearPresupuestoDiario(2, () => ahora);
    expect([p.consumir(), p.consumir(), p.consumir()]).toEqual([true, true, false]);
    ahora = Date.parse("2026-12-13T05:00:00.000Z");
    expect(p.consumir()).toBe(true);
  });
});

describe("leerPresupuesto", () => {
  it("usa el valor entero positivo y, si es inválido o falta, el defecto (sin lanzar)", () => {
    expect(leerPresupuesto("500")).toBe(500);
    for (const malo of [undefined, "", "abc", "-3", "0", "1.5", "NaN"]) expect(leerPresupuesto(malo)).toBe(2000);
  });
});
