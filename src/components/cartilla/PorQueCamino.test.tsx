// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Orientador } from "@/components/Orientador";
import { PorQueCamino } from "./PorQueCamino";
import { AlmacenFalso } from "../../../tests/almacen-falso";
import { respuestaRuta } from "../../../tests/respuestas-falsas";
import { pasarAEscribir } from "../../../tests/escribir";

const FRASES = ["EXPLICA-UNO la entidad hace esto.", "EXPLICA-DOS por eso va ahí."];

describe("PorQueCamino: resumen pedagógico fijo", () => {
  it("es un botón cerrado que al abrirlo muestra cada frase de la explicación", async () => {
    const u = userEvent.setup();
    render(<PorQueCamino explicacion={FRASES} />);
    const boton = screen.getByText("¿Por qué este camino?");
    const detalles = boton.closest("details");
    expect(detalles?.open).toBe(false);
    await u.click(boton);
    expect(detalles?.open).toBe(true);
    for (const f of FRASES) expect(screen.getByText(f)).toBeTruthy();
  });

  it("sin explicación no muestra nada", () => {
    const { container } = render(<PorQueCamino explicacion={[]} />);
    expect(container.innerHTML).toBe("");
  });
});

let siguientes: Array<() => Response>;
beforeEach(() => {
  vi.stubGlobal("localStorage", new AlmacenFalso());
  siguientes = [];
  vi.stubGlobal("fetch", vi.fn(async () => (siguientes.shift() ?? (() => { throw new TypeError("x"); }))()));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe.each([
  ["la tarjeta", respuestaRuta()],
  ["la remisión", respuestaRuta({ derivado: true, ruta: { id: "orientacion_humana" } })],
  ["la urgencia", respuestaRuta({ urgente: true, ruta: { id: "violencia_familiar", urgente: true } })],
])("¿Por qué este camino? en %s", (_n, r) => {
  it("aparece con el texto fijo de la ruta", async () => {
    const u = userEvent.setup();
    siguientes.push(() => new Response(JSON.stringify(r), { status: 200 }));
    render(<Orientador />);
    pasarAEscribir();
    await u.click(screen.getByRole("button", { name: /Me deben plata/ }));
    const boton = await screen.findByText("¿Por qué este camino?");
    await u.click(boton);
    expect(screen.getByText(FRASES[0]!)).toBeTruthy();
  });
});

describe.each([
  ["la tarjeta", respuestaRuta({ ruta: { sitios: ["casa_justicia"] } })],
  ["la remisión", respuestaRuta({ derivado: true, ruta: { id: "orientacion_humana", sitios: ["casa_justicia"] } })],
  ["la urgencia", respuestaRuta({ urgente: true, ruta: { id: "violencia_familiar", urgente: true, sitios: ["comisaria_familia"] } })],
])("¿Dónde queda? en %s", (_n, r) => {
  it("ofrece buscar la sede sin pedir la ubicación hasta que la persona toque el botón", async () => {
    const geo = vi.fn();
    Object.defineProperty(navigator, "geolocation", { value: { getCurrentPosition: geo }, configurable: true });
    const u = userEvent.setup();
    siguientes.push(() => new Response(JSON.stringify(r), { status: 200 }));
    render(<Orientador />);
    pasarAEscribir();
    await u.click(screen.getByRole("button", { name: /Me deben plata/ }));
    expect(await screen.findByRole("heading", { name: "¿Dónde queda?" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Usar mi ubicación/ })).toBeTruthy();
    expect(geo).not.toHaveBeenCalled();
  });
});
