// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CLAVE_AVISO } from "@/components/aviso-voz";
import { Orientador } from "@/components/Orientador";
import { AlmacenFalso } from "../../../tests/almacen-falso";
import { respuestaRuta } from "../../../tests/respuestas-falsas";

let almacen: AlmacenFalso;
let getUserMedia: ReturnType<typeof vi.fn>;
let siguientes: Array<() => Response>;

class MediaRecorderFalso {
  static isTypeSupported = () => true;
  state = "inactive";
  mimeType = "audio/webm";
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["voz"]) });
    this.onstop?.();
  }
}

beforeEach(() => {
  almacen = new AlmacenFalso();
  vi.stubGlobal("localStorage", almacen);
  getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [] });
  Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia }, configurable: true });
  vi.stubGlobal("MediaRecorder", MediaRecorderFalso);
  siguientes = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      const s = siguientes.shift();
      if (!s) throw new TypeError("sin conexión");
      return s();
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const microfono = () => screen.getByRole("button", { name: /hablar/i });

describe("Inicio por voz: el micrófono primero, escribir si la persona quiere", () => {
  it("por defecto se ve el micrófono grande, 'Prefiero escribir' y la ayuda urgente; no la caja ni las situaciones", () => {
    render(<Orientador />);
    expect(screen.getByRole("heading", { level: 1, name: /¿Qué le está pasando\?/ })).toBeTruthy();
    const mic = microfono();
    expect(mic.className).toMatch(/rounded-full/);
    expect(mic.className).toMatch(/hover:bg-primary/);
    expect(screen.getByText("Toque y cuénteme")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Prefiero escribir/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Alguien de mi casa me hace daño/ })).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("button", { name: /Me deben plata/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Ver a dónde ir/ })).toBeNull();
  });

  it("'Prefiero escribir' abre la caja de texto con el cursor, las situaciones y 'Ver a dónde ir'", async () => {
    const u = userEvent.setup();
    render(<Orientador />);
    await u.click(screen.getByRole("button", { name: /Prefiero escribir/ }));
    expect(screen.getByRole("heading", { level: 1, name: /Escriba qué le pasa/ })).toBeTruthy();
    const caja = screen.getByRole("textbox");
    await waitFor(() => expect(document.activeElement).toBe(caja));
    expect(screen.getByRole("button", { name: /Me deben plata/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Ver a dónde ir/ })).toBeTruthy();
    // dentro de la caja sigue el botón "Hablar" en la esquina
    expect(caja.parentElement?.querySelector("button")?.textContent).toContain("Hablar");
  });

  it("'Mejor hablar' vuelve al micrófono grande", async () => {
    const u = userEvent.setup();
    render(<Orientador />);
    await u.click(screen.getByRole("button", { name: /Prefiero escribir/ }));
    await u.click(screen.getByRole("button", { name: /Mejor hablar/ }));
    expect(screen.getByText("Toque y cuénteme")).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("al terminar de hablar, abre la caja de texto ya llena con lo dictado y el cursor ahí", async () => {
    almacen.setItem(CLAVE_AVISO, "1");
    siguientes.push(() => new Response(JSON.stringify({ texto: "el vecino pone música muy duro" }), { status: 200 }));
    const u = userEvent.setup();
    render(<Orientador />);
    await u.click(microfono());
    await u.click(await screen.findByRole("button", { name: /terminar/i }));
    const caja = (await screen.findByRole("textbox")) as HTMLTextAreaElement;
    expect(caja.value).toContain("el vecino pone música muy duro");
    await waitFor(() => expect(document.activeElement).toBe(caja));
    expect(screen.getByRole("button", { name: /Ver a dónde ir/ })).toBeTruthy();
  });

  it("'Prefiero escribir' mientras graba corta sin enviar la voz", async () => {
    almacen.setItem(CLAVE_AVISO, "1");
    const u = userEvent.setup();
    render(<Orientador />);
    await u.click(microfono());
    await screen.findByRole("button", { name: /Grabando/ });
    await u.click(screen.getByRole("button", { name: /Prefiero escribir/ }));
    expect(screen.getByRole("textbox")).toBeTruthy();
    await new Promise((r) => setTimeout(r, 20));
    expect(fetch).not.toHaveBeenCalled();
  });

  it("en el aviso, 'Prefiero escribir' también abre la caja de texto", async () => {
    const u = userEvent.setup();
    render(<Orientador />);
    await u.click(microfono());
    const aviso = await screen.findByRole("dialog", { name: "Antes de hablar" });
    await u.click(within(aviso).getByRole("button", { name: "Prefiero escribir" }));
    expect(screen.getByRole("textbox")).toBeTruthy();
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it("la ayuda urgente funciona desde el micrófono, sin escribir", async () => {
    siguientes.push(
      () => new Response(JSON.stringify(respuestaRuta({ urgente: true, ruta: { id: "violencia_familiar", urgente: true } })), { status: 200 }),
    );
    const u = userEvent.setup();
    render(<Orientador />);
    await u.click(screen.getByRole("button", { name: /Alguien de mi casa me hace daño/ }));
    expect(await screen.findByRole("link", { name: /123/ })).toBeTruthy();
  });
});
