// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Orientador } from "@/components/Orientador";
import { NAVEGAR_SEGURO, URGENTE } from "@/components/contenido-fijo";
import { AlmacenFalso } from "../../../tests/almacen-falso";
import { respuestaRuta } from "../../../tests/respuestas-falsas";
import { pasarAEscribir } from "../../../tests/escribir";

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

async function aLaUrgencia(r: ReturnType<typeof respuestaRuta>, relacionadas?: () => React.ReactNode) {
  const u = userEvent.setup();
  siguientes.push(() => new Response(JSON.stringify(r), { status: 200 }));
  render(<Orientador relacionadas={relacionadas} />);
  pasarAEscribir();
  await u.click(screen.getByRole("button", { name: /Alguien de mi casa me hace daño/ }));
  return u;
}

describe.each([
  ["violencia_familiar", respuestaRuta({ urgente: true, ruta: { id: "violencia_familiar", urgente: true } })],
  ["orientacion_humana", respuestaRuta({ urgente: true, derivado: true, ruta: { id: "orientacion_humana" } })],
])("Pantalla urgente con %s (CA54 enmendado, CA72, CA5)", (_n, r) => {
  it("el h1 de acogida recibe el foco y el primer elemento interactivo de main es tel:123 'llame al 123'", async () => {
    await aLaUrgencia(r);
    const h1 = await screen.findByRole("heading", { level: 1, name: URGENTE.acogida });
    expect(document.activeElement).toBe(h1);
    const primero = screen.getByRole("main").querySelector("a, button");
    expect(primero?.getAttribute("href")).toBe("tel:123");
    expect(primero?.textContent).toContain("llame al 123");
  });

  it("CA72: no hay pie fijo, pregunta ni preguntas relacionadas, y 'compi' es solo para lectores de pantalla", async () => {
    const relacionadas = vi.fn(() => <p>FAQ</p>);
    await aLaUrgencia(r, relacionadas);
    await screen.findByRole("heading", { level: 1, name: URGENTE.acogida });
    expect(document.querySelector("footer")).toBeNull();
    expect(screen.queryByText(/Pregunta \d de máximo/)).toBeNull();
    expect(relacionadas).not.toHaveBeenCalled();
    expect(screen.getByText("compi").className).toContain("sr-only");
    // La pantalla de remisión no sustituye a la urgente (CA5).
    expect(screen.queryByText(/Una persona puede ayudarle/)).toBeNull();
  });

  it("CA80: muestra solo texto de la ruta y de contenido-fijo: líneas, pasos, documentos y navegar seguro", async () => {
    await aLaUrgencia(r);
    await screen.findByRole("heading", { level: 1, name: URGENTE.acogida });
    const texto = document.body.textContent ?? "";
    for (const t of [r.ruta.autoridad, ...r.ruta.pasos, ...r.ruta.documentos, NAVEGAR_SEGURO.titulo, ...URGENTE.lineas.map((l) => l.descripcion)]) {
      expect(texto).toContain(t);
    }
    expect(texto).not.toContain("RESUMEN-DEL-MODELO");
  });
});

describe("Pantalla urgente: Léamelo (no se pierde la lectura en voz alta que tenía la tarjeta anterior)", () => {
  it("con speechSynthesis disponible, la pantalla urgente ofrece Léamelo después del 123", async () => {
    vi.stubGlobal("speechSynthesis", { speak: vi.fn(), cancel: vi.fn(), getVoices: () => [] });
    await aLaUrgencia(respuestaRuta({ urgente: true, ruta: { id: "violencia_familiar", urgente: true } }));
    const leer = await screen.findByRole("button", { name: "Léamelo" });
    const primero = screen.getByRole("main").querySelector("a, button");
    expect(primero?.getAttribute("href")).toBe("tel:123");
    expect(leer).toBeTruthy();
  });
});

describe("Pantalla urgente: acogida por ruta y audífonos", () => {
  it("con mensaje_empatico, el h1 con foco lo muestra; sin él, muestra URGENTE.acogida", async () => {
    const frase = "Le creemos. Usted no tiene la culpa. Puede pedir ayuda a su ritmo.";
    await aLaUrgencia(respuestaRuta({ urgente: true, ruta: { id: "violencia_familiar", urgente: true, mensaje_empatico: frase } }));
    const h1 = await screen.findByRole("heading", { level: 1, name: frase });
    expect(document.activeElement).toBe(h1);
    expect(screen.getByRole("main").querySelector("a, button")?.getAttribute("href")).toBe("tel:123");
  });

  it("junto a Léamelo aparece el aviso de audífonos y la voz no arranca sola", async () => {
    const speak = vi.fn();
    vi.stubGlobal("speechSynthesis", { speak, cancel: vi.fn(), getVoices: () => [] });
    await aLaUrgencia(respuestaRuta({ urgente: true, ruta: { id: "violencia_familiar", urgente: true } }));
    await screen.findByRole("button", { name: "Léamelo" });
    expect(screen.getByText(URGENTE.audifonos)).toBeTruthy();
    expect(URGENTE.audifonos).toBe("Si alguien puede oír, use audífonos.");
    expect(speak).not.toHaveBeenCalled();
  });
});

describe("Pantalla urgente: salida y reinicio", () => {
  it("'Consultar otro problema' vuelve al inicio", async () => {
    const u = await aLaUrgencia(respuestaRuta({ urgente: true }));
    await u.click(await screen.findByRole("button", { name: URGENTE.otroProblema }));
    await screen.findByRole("heading", { level: 1, name: /qué le está pasando/i });
  });

  it("las líneas publicadas son solo la 123 y la 155", async () => {
    await aLaUrgencia(respuestaRuta({ urgente: true }));
    await screen.findByRole("heading", { level: 1, name: URGENTE.acogida });
    const telefonos = [...document.querySelectorAll<HTMLAnchorElement>("a[href^='tel:']")].map((a) => a.getAttribute("href"));
    expect(telefonos).toEqual(["tel:123", "tel:155"]);
  });
});

describe("Pantalla urgente: guardar solo los datos de contacto (modo discreto)", () => {
  it("ofrece 'Datos de contacto' sin enlace, QR ni impresión, y el 123 sigue de primero", async () => {
    await aLaUrgencia(respuestaRuta({ urgente: true, ruta: { id: "violencia_familiar", urgente: true } }));
    await screen.findByRole("button", { name: "Copiar datos de contacto" });
    expect(screen.getByRole("button", { name: "Enviar por WhatsApp" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /imprimir/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /enlace/i })).toBeNull();
    expect(screen.queryByRole("img", { name: /qr/i })).toBeNull();
    expect(screen.getByRole("main").querySelector("a, button")?.getAttribute("href")).toBe("tel:123");
  });
});
