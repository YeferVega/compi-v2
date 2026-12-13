// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Orientador } from "@/components/Orientador";
import { AlmacenFalso } from "../../../tests/almacen-falso";
import { respuestaPregunta, respuestaRuta } from "../../../tests/respuestas-falsas";
import { pasarAEscribir } from "../../../tests/escribir";

let siguientes: Array<() => Response | Promise<Response>>;
beforeEach(() => {
  vi.stubGlobal("localStorage", new AlmacenFalso());
  siguientes = [];
  vi.stubGlobal("fetch", vi.fn(async () => (siguientes.shift() ?? (() => { throw new TypeError("x"); }))()));
});
afterEach(() => vi.unstubAllGlobals());

const respuesta = (cuerpo: unknown) => () => new Response(JSON.stringify(cuerpo), { status: 200 });

describe("Criterio 4: una sola región de estado que anuncia sin mover el foco", () => {
  it("anuncia 'Buscando a dónde ir…' y luego 'Su ruta está lista' en la misma región, con el foco en el título", async () => {
    const u = userEvent.setup();
    let soltar: (r: Response) => void = () => {};
    siguientes.push(() => new Promise<Response>((r) => (soltar = r)));
    render(<Orientador />);
    pasarAEscribir();
    await u.click(screen.getByRole("button", { name: "Me deben plata" }));
    const region = screen.getByRole("status");
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(region.textContent).toBe("Buscando a dónde ir…");
    soltar(new Response(JSON.stringify(respuestaRuta()), { status: 200 }));
    const h1 = await screen.findByRole("heading", { level: 1, name: /AUTORIDAD-UNICA/ });
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.getByRole("status")).toBe(region); // el mismo nodo: el lector sí anuncia el cambio
    expect(region.textContent).toBe("Su ruta está lista");
    await waitFor(() => expect(document.activeElement).toBe(h1));
  });

  it.each([
    ["urgente", respuestaRuta({ urgente: true })],
    ["remisión", respuestaRuta({ derivado: true })],
  ])("también anuncia 'Su ruta está lista' en la pantalla %s", async (_n, caso) => {
    const u = userEvent.setup();
    siguientes.push(respuesta(caso));
    render(<Orientador />);
    pasarAEscribir();
    await u.click(screen.getByRole("button", { name: "Me deben plata" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Su ruta está lista"));
    expect(screen.getAllByRole("status")).toHaveLength(1);
  });
});

describe("Criterio 5: todo botón y enlace tiene nombre accesible", () => {
  it("Inicio, Pregunta, Tarjeta, Remisión y Urgente", async () => {
    const u = userEvent.setup();
    const casos = [respuestaPregunta(), respuestaRuta(), respuestaRuta({ derivado: true }), respuestaRuta({ urgente: true })];
    for (const [i, caso] of casos.entries()) {
      siguientes.push(respuesta(caso));
      const { unmount } = render(<Orientador />);
      const revisar = () => {
        const todos = [...screen.getAllByRole("button"), ...screen.queryAllByRole("link")];
        expect(todos.length).toBeGreaterThan(0);
        for (const el of todos) {
          const etiqueta = el.getAttribute("aria-label") ?? el.getAttribute("aria-labelledby") ?? el.textContent ?? "";
          expect(etiqueta.trim(), `${el.tagName} sin nombre: ${el.outerHTML.slice(0, 80)}`).not.toBe("");
        }
      };
      if (i === 0) revisar(); // Inicio con el micrófono
      pasarAEscribir();
      if (i === 0) revisar(); // Inicio con la caja de texto
      await u.click(screen.getByRole("button", { name: "Me deben plata" }));
      await screen.findByRole("heading", { level: 1 });
      revisar();
      unmount();
    }
  });
});

describe("Criterios 1 y 2: texto largo y foco en el CSS", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  it("las palabras largas se parten en vez de desbordar a los lados", () => {
    expect(css).toMatch(/\.compi\s*\{[^}]*overflow-wrap:\s*break-word/);
  });
  it("los enlaces largos se parten y nada fija un ancho en px", () => {
    expect(css).toMatch(/\.compi a\s*\{[^}]*overflow-wrap:\s*anywhere/);
    expect(css).not.toMatch(/(?<!max-|min-)width:\s*\d+px/);
  });
  it("el foco tiene 2 px o más y es visible también sobre la franja azul", () => {
    expect(css).toMatch(/:focus-visible\s*\{\s*outline:\s*([3-9]|\d{2,})px solid/);
    expect(css).toMatch(/header :focus-visible\s*\{\s*outline-color/);
  });
});
