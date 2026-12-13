// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Orientador } from "@/components/Orientador";
import { AlmacenFalso } from "../../../tests/almacen-falso";
import { respuestaPregunta, respuestaRuta } from "../../../tests/respuestas-falsas";
import { SITIO_NEUTRO } from "./salir";
import { pasarAEscribir } from "../../../tests/escribir";

const RELATO = "RELATO-SECRETO mi vecino hace ruido";
let almacen: AlmacenFalso;
let replace: ReturnType<typeof vi.fn>;
let assign: ReturnType<typeof vi.fn>;
let cancelar: ReturnType<typeof vi.fn>;
let pausas: ReturnType<typeof vi.fn<() => void>>;
let grabadores: MediaRecorderFalso[];
let urls: string[];
let senales: AbortSignal[];
let siguientes: Array<() => Response | Promise<Response>>;

class MediaRecorderFalso {
  static isTypeSupported = () => true;
  state = "inactive";
  mimeType = "audio/webm";
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor() {
    grabadores.push(this);
  }
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["voz"]) });
    this.onstop?.();
  }
}

class AudioFalso {
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public src: string) {}
  play = async () => {};
  pause = () => pausas();
}

const json = (cuerpo: unknown, status = 200) => () => new Response(JSON.stringify(cuerpo), { status });

beforeEach(() => {
  almacen = new AlmacenFalso();
  almacen.setItem("compi-aviso-voz", "1");
  vi.stubGlobal("localStorage", almacen);
  replace = vi.fn();
  assign = vi.fn();
  cancelar = vi.fn();
  pausas = vi.fn<() => void>();
  grabadores = [];
  urls = [];
  senales = [];
  siguientes = [];
  vi.stubGlobal("location", { replace, assign, href: "http://localhost/" });
  vi.stubGlobal("speechSynthesis", { speak: vi.fn(), cancel: cancelar, getVoices: () => [] });
  vi.stubGlobal("SpeechSynthesisUtterance", class { constructor(public text: string) {} });
  vi.stubGlobal("MediaRecorder", MediaRecorderFalso);
  vi.stubGlobal("Audio", AudioFalso);
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:falso" }));
  Object.defineProperty(navigator, "mediaDevices", {
    value: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [] }) },
    configurable: true,
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      urls.push(String(url));
      if (init?.signal) senales.push(init.signal);
      if (String(url).startsWith("/api/voz")) return new Response("mp3", { status: 200 });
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

const cajaDeRelato = () => screen.getByLabelText(/escriba qué le pasa/i) as HTMLTextAreaElement;
const salir = (u: ReturnType<typeof userEvent.setup>) => u.click(screen.getByRole("button", { name: /salir rápido/i }));

describe("Salida rápida (CA70)", () => {
  it("con un relato en la pantalla: cubre, borra el estado, calla y reemplaza la página (nunca assign)", async () => {
    const u = userEvent.setup();
    render(<Orientador />);
    pasarAEscribir();
    await u.type(cajaDeRelato(), RELATO);
    await salir(u);
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith(SITIO_NEUTRO);
    expect(assign).not.toHaveBeenCalled();
    // Vuelve al micrófono; al abrir la caja, está vacía.
    expect(screen.queryByRole("textbox")).toBeNull();
    pasarAEscribir();
    expect(cajaDeRelato().value).toBe("");
    expect(cancelar).toHaveBeenCalled();
    expect(almacen.getItem("compi-aviso-voz")).toBeNull();
    expect(document.body.lastElementChild?.getAttribute("aria-hidden")).toBe("true");
  });

  it("con una consulta en vuelo la aborta y no muestra su respuesta", async () => {
    const u = userEvent.setup();
    let soltar: (r: Response) => void = () => {};
    siguientes.push(() => new Promise<Response>((r) => (soltar = r)));
    render(<Orientador />);
    pasarAEscribir();
    await u.type(cajaDeRelato(), RELATO);
    await u.click(screen.getByRole("button", { name: "Ver a dónde ir" }));
    await waitFor(() => expect(senales).toHaveLength(1));
    await salir(u);
    expect(senales[0]?.aborted).toBe(true);
    await act(async () => soltar(new Response(JSON.stringify(respuestaRuta()), { status: 200 })));
    expect(screen.queryByRole("heading", { name: /AUTORIDAD-UNICA/ })).toBeNull();
  });

  it("con una grabación en curso la detiene y descarta el audio (no se transcribe)", async () => {
    const u = userEvent.setup();
    render(<Orientador />);
    // Desde el micrófono grande del inicio.
    await u.click(screen.getByRole("button", { name: /hablar/i }));
    await waitFor(() => expect(grabadores[0]?.state).toBe("recording"));
    await salir(u);
    expect(grabadores[0]?.state).toBe("inactive");
    expect(urls.filter((x) => x.includes("transcribir"))).toEqual([]);
    expect(replace).toHaveBeenCalledWith(SITIO_NEUTRO);
  });

  it("desde la tarjeta con audio sonando, lo pausa y vuelve al inicio", async () => {
    const u = userEvent.setup();
    siguientes.push(json(respuestaRuta()));
    render(<Orientador />);
    pasarAEscribir();
    await u.type(cajaDeRelato(), RELATO);
    await u.click(screen.getByRole("button", { name: "Ver a dónde ir" }));
    await u.click(await screen.findByRole("button", { name: "Léamelo" }));
    await salir(u);
    expect(pausas).toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith(SITIO_NEUTRO);
    await screen.findByRole("heading", { level: 1, name: /qué le está pasando/i });
  });

  it("desde la pregunta vuelve al inicio sin conservar nada", async () => {
    const u = userEvent.setup();
    siguientes.push(json(respuestaPregunta()));
    render(<Orientador />);
    pasarAEscribir();
    await u.type(cajaDeRelato(), RELATO);
    await u.click(screen.getByRole("button", { name: "Ver a dónde ir" }));
    await screen.findByRole("heading", { level: 1, name: /PREGUNTA-UNICA/ });
    await salir(u);
    await screen.findByRole("heading", { level: 1, name: /qué le está pasando/i });
    pasarAEscribir();
    expect(cajaDeRelato().value).toBe("");
  });

  it("CA71: Shift tres veces seguidas sale; otra tecla no", async () => {
    render(<Orientador />);
    pasarAEscribir();
    fireEvent.keyDown(window, { key: "a" });
    for (let i = 0; i < 2; i++) fireEvent.keyDown(window, { key: "Shift" });
    expect(replace).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: "Shift" });
    expect(replace).toHaveBeenCalledWith(SITIO_NEUTRO);
  });
});
