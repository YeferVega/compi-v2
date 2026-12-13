import { describe, expect, it, vi } from "vitest";
import type { Clasificacion, Clasificador } from "@/domain/clasificacion";
import { crearLimitador, crearPresupuestoDiario } from "@/domain/limite";
import { MATRIZ } from "@/domain/matriz";
import { clasificadorConControl } from "@/server/orientacion";

const deIA: Clasificacion = { ruta_id: "alimentos", confianza: "alta", urgente: false, pregunta_aclaratoria: null, resumen: null, modo: "ia" };

function montar(opciones: { max?: number; presupuesto?: number; ahora?: () => number } = {}) {
  const ahora = opciones.ahora ?? (() => 0);
  const ia = vi.fn(async () => deIA);
  const principal: Clasificador = { clasificar: ia };
  const log = vi.fn();
  const control = {
    limitador: crearLimitador({ max: opciones.max ?? 15, ventanaMs: 60_000, maxClaves: 100 }, ahora),
    presupuesto: crearPresupuestoDiario(opciones.presupuesto ?? 1000, ahora),
    log,
  };
  return { ia, log, control, clasificador: (ip: string) => clasificadorConControl(principal, MATRIZ, ip, control) };
}

describe("clasificadorConControl", () => {
  it("CA61: la llamada 16 de la misma IP en 60 s usa el respaldo sin llamar al modelo; otra IP sigue en ia", async () => {
    let t = 0;
    const m = montar({ ahora: () => t });
    for (let i = 0; i < 15; i++) expect((await m.clasificador("1.1.1.1").clasificar("x", [])).modo).toBe("ia");
    expect((await m.clasificador("1.1.1.1").clasificar("mi vecino pone musica", [])).modo).toBe("respaldo");
    expect(m.ia).toHaveBeenCalledTimes(15);
    expect((await m.clasificador("2.2.2.2").clasificar("x", [])).modo).toBe("ia");
    t = 60_000;
    expect((await m.clasificador("1.1.1.1").clasificar("x", [])).modo).toBe("ia");
  });

  it("CA63: con el presupuesto agotado el modo es respaldo y la urgencia se sigue detectando (R2, R5)", async () => {
    const m = montar({ presupuesto: 1 });
    expect((await m.clasificador("1.1.1.1").clasificar("x", [])).modo).toBe("ia");
    const c = await m.clasificador("2.2.2.2").clasificar("mi pareja me pegó y tengo miedo", []);
    expect(c).toMatchObject({ modo: "respaldo", urgente: true, ruta_id: "violencia_familiar" });
    expect(m.ia).toHaveBeenCalledTimes(1);
  });

  it("CA63: el presupuesto se reinicia a las 00:00 de Bogotá", async () => {
    let ahora = Date.parse("2026-12-13T04:59:59.999Z");
    const m = montar({ presupuesto: 1, ahora: () => ahora });
    await m.clasificador("1.1.1.1").clasificar("x", []);
    expect((await m.clasificador("2.2.2.2").clasificar("x", [])).modo).toBe("respaldo");
    ahora = Date.parse("2026-12-13T05:00:00.000Z");
    expect((await m.clasificador("3.3.3.3").clasificar("x", [])).modo).toBe("ia");
  });

  it("un límite por IP no gasta el presupuesto diario", async () => {
    const m = montar({ max: 1, presupuesto: 2 });
    await m.clasificador("1.1.1.1").clasificar("x", []);
    await m.clasificador("1.1.1.1").clasificar("x", []); // limitada por IP
    expect((await m.clasificador("2.2.2.2").clasificar("x", [])).modo).toBe("ia"); // queda 1 del presupuesto
  });

  it("CA64: el log lleva solo el tipo, sin la IP ni el texto de la persona", async () => {
    const m = montar({ max: 1, presupuesto: 1 });
    await m.clasificador("203.0.113.7").clasificar("secreto de la persona", []);
    await m.clasificador("203.0.113.7").clasificar("secreto de la persona", []); // limite_ip
    await m.clasificador("198.51.100.9").clasificar("otro secreto", []); // presupuesto
    const registro = JSON.stringify(m.log.mock.calls);
    expect(registro).toContain("limite_ip");
    expect(registro).toContain("presupuesto");
    for (const prohibido of ["203.0.113.7", "198.51.100.9", "secreto"]) expect(registro).not.toContain(prohibido);
  });
});
