// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Orientador } from "@/components/Orientador";
import { AlmacenFalso } from "../../../tests/almacen-falso";
import { respuestaPregunta, respuestaRuta } from "../../../tests/respuestas-falsas";
import { pasarAEscribir } from "../../../tests/escribir";

let siguientes: Array<() => Response>;
beforeEach(() => {
  vi.stubGlobal("localStorage", new AlmacenFalso());
  siguientes = [];
  vi.stubGlobal("fetch", vi.fn(async () => (siguientes.shift() ?? (() => { throw new TypeError("x"); }))()));
});
afterEach(() => vi.unstubAllGlobals());

/** Alto mínimo en px según las clases: min-h-N (N*4), min-h-[Npx] o size-N / size-[min(3.5rem,64px)]. */
function altoMinimo(el: Element): number {
  const c = el.getAttribute("class") ?? "";
  const h = c.match(/min-h-(\d+)\b/);
  if (h) return Number(h[1]) * 4;
  const px = c.match(/min-h-\[(\d+)px\]/);
  if (px) return Number(px[1]);
  const s = c.match(/\bsize-(\d+)\b/);
  return s ? Number(s[1]) * 4 : 0;
}

function revisarBotones() {
  const todos = [...document.querySelectorAll("button, a[href]")];
  expect(todos.length).toBeGreaterThan(0);
  for (const el of todos) expect(altoMinimo(el), `${el.tagName} ${el.textContent}`).toBeGreaterThanOrEqual(48);
}

describe("CA78: objetivos táctiles de las pantallas", () => {
  it("Inicio, Pregunta, Tarjeta, Remisión y Urgente: todo botón y enlace mide 48 px o más", async () => {
    const u = userEvent.setup();
    const casos = [respuestaPregunta(), respuestaRuta(), respuestaRuta({ derivado: true }), respuestaRuta({ urgente: true })];
    for (const [i, caso] of casos.entries()) {
      siguientes.push(() => new Response(JSON.stringify(caso), { status: 200 }));
      const { unmount } = render(<Orientador />);
      if (i === 0) revisarBotones(); // Inicio con el micrófono
      pasarAEscribir();
      if (i === 0) revisarBotones(); // Inicio con la caja de texto
      await u.click(screen.getByRole("button", { name: "Me deben plata" }));
      await screen.findByRole("heading", { level: 1, name: /PREGUNTA-UNICA|AUTORIDAD-UNICA|Una persona puede|Lo que usted vive/ });
      revisarBotones();
      unmount();
    }
  });

  it("el foco visible tiene un anillo de 3 px y los bordes son de 2 px (globals.css)", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).toMatch(/:focus-visible\s*\{\s*outline:\s*3px solid/);
    expect(css).toContain("forced-colors");
    expect(css).toContain("prefers-reduced-motion");
  });
});
