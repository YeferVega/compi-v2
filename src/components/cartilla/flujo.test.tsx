// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Orientador } from "@/components/Orientador";
import { AlmacenFalso } from "../../../tests/almacen-falso";
import { respuestaPregunta, respuestaRuta } from "../../../tests/respuestas-falsas";
import { pasarAEscribir } from "../../../tests/escribir";

const RELATO = "RELATO-SECRETO el vecino hace ruido";
const RESPUESTA = "RESPUESTA-SECRETA";

let almacen: AlmacenFalso;
let siguientes: Array<() => Response>;
let sesion: { getItem: ReturnType<typeof vi.fn>; setItem: ReturnType<typeof vi.fn>; removeItem: ReturnType<typeof vi.fn> };

beforeEach(() => {
  almacen = new AlmacenFalso();
  vi.stubGlobal("localStorage", almacen);
  sesion = { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() };
  vi.stubGlobal("sessionStorage", sesion);
  vi.stubGlobal("location", { replace: vi.fn(), assign: vi.fn(), href: "http://localhost/" });
  siguientes = [];
  vi.stubGlobal("fetch", vi.fn(async () => (siguientes.shift() ?? (() => { throw new TypeError("x"); }))()));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("CA75 (R6): flujo completo sin rastro del relato", () => {
  it("relato, pregunta, tarjeta y salida: ni historial, ni almacenamiento, ni consola", async () => {
    const u = userEvent.setup();
    const empujar = vi.spyOn(window.history, "pushState");
    const reemplazar = vi.spyOn(window.history, "replaceState");
    const consola = (["log", "error", "warn", "info", "debug"] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    siguientes.push(
      () => new Response(JSON.stringify(respuestaPregunta()), { status: 200 }),
      () => new Response(JSON.stringify(respuestaRuta()), { status: 200 }),
    );
    render(<Orientador />);
    pasarAEscribir();
    await u.type(screen.getByLabelText(/escriba qué le pasa/i), RELATO);
    await u.click(screen.getByRole("button", { name: "Ver a dónde ir" }));
    await u.type(await screen.findByLabelText(/su respuesta/i), RESPUESTA);
    await u.click(screen.getByRole("button", { name: "Responder" }));
    await screen.findByRole("heading", { level: 1, name: /AUTORIDAD-UNICA/ });
    await u.click(screen.getByRole("button", { name: /salir rápido/i }));

    expect(empujar).not.toHaveBeenCalled();
    expect(reemplazar).not.toHaveBeenCalled();
    for (const e of almacen.escrituras) expect(e.clave).toBe("compi-aviso-voz");
    expect(almacen.escrituras.map((e) => e.valor).join(" ")).not.toContain("SECRETO");
    expect(sesion.getItem).not.toHaveBeenCalled();
    expect(sesion.setItem).not.toHaveBeenCalled();
    expect(JSON.stringify(consola.flatMap((c) => c.mock.calls))).not.toMatch(/SECRET/);
    expect(window.location.href).not.toMatch(/SECRET/);
  });
});
