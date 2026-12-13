// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Orientador } from "@/components/Orientador";
import { AlmacenFalso } from "../../../tests/almacen-falso";
import { respuestaRuta } from "../../../tests/respuestas-falsas";
import { pasarAEscribir } from "../../../tests/escribir";

let cuerpos: unknown[];
let siguientes: Array<() => Response | Promise<Response>>;
let getUserMedia: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.stubGlobal("localStorage", new AlmacenFalso());
  cuerpos = [];
  siguientes = [];
  getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [] });
  Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia }, configurable: true });
  vi.stubGlobal("MediaRecorder", class { static isTypeSupported = () => true });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      if (typeof init?.body === "string") cuerpos.push(JSON.parse(init.body));
      const siguiente = siguientes.shift();
      if (!siguiente) throw new TypeError("sin conexión");
      return siguiente();
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Pantalla de inicio (CA73, CA50, CA52)", () => {
  it("CA73: tocar 'Me deben plata' envía una sola petición con el cuerpo exacto, sin hechos ni tipo", async () => {
    const u = userEvent.setup();
    let soltar: (r: Response) => void = () => {};
    siguientes.push(() => new Promise<Response>((r) => (soltar = r)));
    render(<Orientador />);
    pasarAEscribir();
    await u.click(screen.getByRole("button", { name: "Me deben plata" }));
    await waitFor(() => expect(cuerpos).toHaveLength(1));
    expect(cuerpos[0]).toEqual({ texto: "Me deben plata", respuestas: [] });
    // Mientras carga, los chips quedan desactivados: un solo envío.
    for (const chip of screen.getAllByRole("button", { name: /Me deben plata|arriendo|cuota|ruido|me hace daño/ })) {
      expect((chip as HTMLButtonElement).disabled).toBe(true);
    }
    soltar(new Response(JSON.stringify(respuestaRuta()), { status: 200 }));
    await screen.findByRole("heading", { name: "Vaya a" });
    expect(cuerpos).toHaveLength(1);
  });

  it("un chip reemplaza el texto que ya estaba escrito", async () => {
    const u = userEvent.setup();
    render(<Orientador />);
    pasarAEscribir();
    await u.type(screen.getByLabelText(/escriba qué le pasa/i), "algo que escribí antes");
    await u.click(screen.getByRole("button", { name: "El vecino hace mucho ruido" }));
    await waitFor(() => expect(cuerpos).toHaveLength(1));
    expect(cuerpos[0]).toEqual({ texto: "El vecino hace mucho ruido", respuestas: [] });
  });

  it("el chip de daño envía su texto tal cual a /api/orientar", async () => {
    const u = userEvent.setup();
    render(<Orientador />);
    pasarAEscribir();
    await u.click(screen.getByRole("button", { name: /Alguien de mi casa me hace daño/ }));
    await waitFor(() => expect(cuerpos).toHaveLength(1));
    expect(cuerpos[0]).toEqual({ texto: "Alguien de mi casa me hace daño o me da miedo", respuestas: [] });
  });

  it("tiene un h1, el campo del relato con su micrófono y los chips en una lista", () => {
    render(<Orientador />);
    pasarAEscribir();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Hablar" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Mejor hablar/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ver a dónde ir" })).toBeTruthy();
    expect(screen.getAllByRole("listitem").length).toBeGreaterThanOrEqual(5);
  });

  it("'Cómo cuidamos lo que escribe' cuenta lo nuestro: Claude para el texto, OpenAI o el teléfono para la voz", () => {
    render(<Orientador />);
    pasarAEscribir();
    const desplegable = screen.getByText("Cómo cuidamos lo que escribe").closest("details");
    expect(desplegable?.textContent).toMatch(/Claude/);
    expect(desplegable?.textContent).toMatch(/OpenAI/);
    expect(desplegable?.textContent).toMatch(/Ley 1581/);
  });

  it("CA52: sin consentimiento, 'Hablar' muestra el aviso y no toca el micrófono", async () => {
    const u = userEvent.setup();
    render(<Orientador />);
    // Desde el micrófono grande del inicio.
    await u.click(screen.getByRole("button", { name: /hablar/i }));
    await screen.findByRole("heading", { name: "Antes de hablar" });
    expect(getUserMedia).not.toHaveBeenCalled();
  });
});
