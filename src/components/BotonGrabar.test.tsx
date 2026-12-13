// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CLAVE_AVISO } from "@/components/aviso-voz";
import { BotonGrabar } from "@/components/BotonGrabar";
import { AlmacenFalso } from "../../tests/almacen-falso";

const getUserMedia = vi.fn();
const reconocedores: unknown[] = [];
let almacen: AlmacenFalso;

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

function Arnes({ onTexto = () => {} }: { onTexto?: (t: string) => void }) {
  const campo = useRef<HTMLTextAreaElement>(null);
  return (
    <>
      <textarea aria-label="relato" ref={campo} defaultValue="MI-TEXTO-ESCRITO" />
      <BotonGrabar onTexto={onTexto} campoRef={campo} />
    </>
  );
}

function fetchTranscribir(status: number, cuerpo: unknown = {}) {
  const f = vi.fn(async () => new Response(JSON.stringify(cuerpo), { status }));
  vi.stubGlobal("fetch", f);
  return f;
}

beforeEach(() => {
  almacen = new AlmacenFalso();
  vi.stubGlobal("localStorage", almacen);
  getUserMedia.mockReset().mockResolvedValue({ getTracks: () => [] });
  reconocedores.length = 0;
  vi.stubGlobal("MediaRecorder", MediaRecorderFalso);
  Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia }, configurable: true });
});
afterEach(() => vi.unstubAllGlobals());

/** El interruptor "Hablar en vez de escribir": encenderlo equivale al antiguo botón "Hablar". */
const hablar = () => screen.getByRole("switch", { name: /hablar/i });

describe("BotonGrabar: aviso antes de grabar (CA50, CA51, CA52)", () => {
  it("sin consentimiento, 'Hablar' abre el aviso con el foco en su título y no graba", async () => {
    const u = userEvent.setup();
    render(<Arnes />);
    await u.click(hablar());
    const titulo = await screen.findByRole("heading", { name: "Antes de hablar" });
    expect(document.activeElement).toBe(titulo);
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it("no inicia el dictado del navegador antes del aviso", async () => {
    vi.stubGlobal("MediaRecorder", undefined);
    const construir = vi.fn();
    vi.stubGlobal("SpeechRecognition", class { constructor() { construir(); } start() {} stop() {} });
    const u = userEvent.setup();
    render(<Arnes />);
    await u.click(hablar());
    await screen.findByRole("heading", { name: "Antes de hablar" });
    expect(construir).not.toHaveBeenCalled();
  });

  it("'Entiendo, quiero hablar' guarda '1', graba en el mismo toque y la próxima vez no hay aviso", async () => {
    const u = userEvent.setup();
    const { unmount } = render(<Arnes />);
    await u.click(hablar());
    await u.click(await screen.findByRole("button", { name: "Entiendo, quiero hablar" }));
    expect(almacen.getItem(CLAVE_AVISO)).toBe("1");
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("heading", { name: "Antes de hablar" })).toBeNull();
    unmount();

    getUserMedia.mockClear();
    render(<Arnes />);
    await u.click(hablar());
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("heading", { name: "Antes de hablar" })).toBeNull();
  });

  it("'Prefiero escribir' no graba, no guarda nada y pasa el foco al campo de texto", async () => {
    const u = userEvent.setup();
    render(<Arnes />);
    await u.click(hablar());
    await u.click(await screen.findByRole("button", { name: "Prefiero escribir" }));
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(almacen.escrituras).toEqual([]);
    expect(document.activeElement).toBe(screen.getByLabelText("relato"));
  });

  it.each([["otra versión", "2"], ["ilegible", "%%%"]])("con consentimiento de %s se muestra el aviso", async (_n, valor) => {
    almacen.setItem(CLAVE_AVISO, valor);
    const u = userEvent.setup();
    render(<Arnes />);
    await u.click(hablar());
    await screen.findByRole("heading", { name: "Antes de hablar" });
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it("con un localStorage que lanza error se muestra el aviso antes de grabar", async () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("bloqueado");
      },
      setItem: () => {
        throw new Error("bloqueado");
      },
    });
    const u = userEvent.setup();
    render(<Arnes />);
    await u.click(hablar());
    await screen.findByRole("heading", { name: "Antes de hablar" });
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it("muestra siempre la línea fija bajo el micrófono", () => {
    render(<Arnes />);
    expect(screen.getByText(/Su voz se envía a otra empresa para pasarla a texto/)).toBeTruthy();
  });
});

describe("BotonGrabar: fallos (CA57)", () => {
  beforeEach(() => almacen.setItem(CLAVE_AVISO, "1"));

  async function grabarYParar(u: ReturnType<typeof userEvent.setup>) {
    await u.click(hablar());
    await waitFor(() => expect(getUserMedia).toHaveBeenCalled());
    await u.click(await screen.findByRole("button", { name: /terminar|parar|grabando/i }));
  }

  it("501 y sin dictado: alerta 'Escriba su caso o use el micrófono del teclado' y el texto se conserva", async () => {
    fetchTranscribir(501);
    const u = userEvent.setup();
    render(<Arnes />);
    await grabarYParar(u);
    expect((await screen.findByRole("alert")).textContent).toMatch(/Escriba su caso o use el micrófono del teclado/);
    expect((screen.getByLabelText("relato") as HTMLTextAreaElement).value).toBe("MI-TEXTO-ESCRITO");
  });

  it("permiso denegado: 'Para hablar, permita el uso del micrófono.' y los pasos para permitirlo", async () => {
    getUserMedia.mockRejectedValue(new DOMException("no", "NotAllowedError"));
    const u = userEvent.setup();
    render(<Arnes />);
    await u.click(hablar());
    const alerta = await screen.findByRole("alert");
    expect(alerta.textContent).toContain("Para hablar, permita el uso del micrófono.");
    expect(alerta.querySelectorAll("ol li")).toHaveLength(3);
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });

  it("otro fallo del micrófono (no es un bloqueo) sigue mostrando solo el mensaje corto", async () => {
    getUserMedia.mockRejectedValue(new DOMException("sin micrófono", "NotFoundError"));
    const u = userEvent.setup();
    render(<Arnes />);
    await u.click(hablar());
    expect((await screen.findByRole("alert")).textContent).toBe("Para hablar, permita el uso del micrófono.");
  });

  it("429: no reintenta, muestra el paso al teclado y el foco va al campo de texto", async () => {
    const f = fetchTranscribir(429, { error: "Demasiadas peticiones" });
    const u = userEvent.setup();
    render(<Arnes />);
    await grabarYParar(u);
    expect((await screen.findByRole("alert")).textContent).toMatch(/Hay muchas consultas ahora\. Escriba su caso/);
    expect(f).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(screen.getByLabelText("relato"));
  });

  it("200: entrega el texto transcrito", async () => {
    fetchTranscribir(200, { texto: "hola desde la voz" });
    const alTexto = vi.fn();
    const u = userEvent.setup();
    render(<Arnes onTexto={alTexto} />);
    await grabarYParar(u);
    await waitFor(() => expect(alTexto).toHaveBeenCalledWith("hola desde la voz"));
  });

  it("sin MediaRecorder ni dictado no hay botón y queda la línea del teclado", () => {
    vi.stubGlobal("MediaRecorder", undefined);
    // jsdom no define "MediaRecorder" en window: se quita del todo
    delete (window as unknown as Record<string, unknown>).MediaRecorder;
    render(<Arnes />);
    expect(screen.queryByRole("button", { name: /hablar/i })).toBeNull();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.getByText(/micrófono del teclado/)).toBeTruthy();
  });
});

describe("BotonGrabar: aviso visible y permiso del micrófono", () => {
  it("el aviso es una ventana encima de todo (dialog modal) y explica que hay que tocar 'Permitir'", async () => {
    const u = userEvent.setup();
    render(<Arnes />);
    await u.click(hablar());
    const ventana = await screen.findByRole("dialog", { name: "Antes de hablar" });
    expect(ventana.getAttribute("aria-modal")).toBe("true");
    expect(ventana.textContent).toContain("Permitir");
  });

  it("con Tab el foco da la vuelta dentro del aviso y no se escapa a la página de atrás", async () => {
    const u = userEvent.setup();
    render(<Arnes />);
    await u.click(hablar());
    const ventana = await screen.findByRole("dialog", { name: "Antes de hablar" });
    for (let i = 0; i < 5; i++) {
      await u.tab();
      expect(ventana.contains(document.activeElement)).toBe(true);
    }
    await u.tab({ shift: true });
    expect(ventana.contains(document.activeElement)).toBe(true);
  });

  it("Esc cierra el aviso sin grabar y devuelve el foco al campo de texto", async () => {
    const u = userEvent.setup();
    render(<Arnes />);
    await u.click(hablar());
    await screen.findByRole("dialog", { name: "Antes de hablar" });
    await u.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByLabelText("relato"));
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it("si la persona bloqueó el micrófono, aparece un aviso destacado con los pasos para permitirlo", async () => {
    almacen.setItem(CLAVE_AVISO, "1");
    getUserMedia.mockRejectedValue(new DOMException("bloqueado", "NotAllowedError"));
    const u = userEvent.setup();
    render(<Arnes />);
    await u.click(hablar());
    const alerta = await screen.findByRole("alert");
    expect(alerta.textContent).toContain("El micrófono está bloqueado");
    expect(alerta.textContent).toContain("Permitir");
    await u.click(screen.getByRole("button", { name: "Prefiero escribir" }));
    expect(document.activeElement).toBe(screen.getByLabelText("relato"));
  });
});

describe("BotonGrabar: interruptor para hablar y botón redondo", () => {
  it("empieza apagado: se escribe en el campo y no hay botón de micrófono", () => {
    render(<Arnes />);
    expect(hablar().getAttribute("aria-checked")).toBe("false");
    expect(screen.queryByRole("button", { name: /toque para hablar|grabando/i })).toBeNull();
  });

  it("al aceptar el aviso queda encendido, graba y muestra un botón redondo grande con el micrófono", async () => {
    const u = userEvent.setup();
    render(<Arnes />);
    await u.click(hablar());
    await u.click(await screen.findByRole("button", { name: "Entiendo, quiero hablar" }));
    expect(hablar().getAttribute("aria-checked")).toBe("true");
    const redondo = await screen.findByRole("button", { name: /Grabando… toque para terminar/ });
    expect(redondo.className).toMatch(/rounded-full/);
    expect(redondo.className).toMatch(/size-24/);
    expect(redondo.className).toMatch(/hover:bg-primary/);
    expect(redondo.querySelector("svg")?.getAttribute("data-pictograma")).toBe("microfono");
  });

  it("con el aviso ya aceptado, encender el interruptor graba de una vez; el botón redondo termina y deja grabar otra vez", async () => {
    almacen.setItem(CLAVE_AVISO, "1");
    fetchTranscribir(200, { texto: "uno" });
    const u = userEvent.setup();
    render(<Arnes />);
    await u.click(hablar());
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(1));
    await u.click(await screen.findByRole("button", { name: /Grabando… toque para terminar/ }));
    const otra = await screen.findByRole("button", { name: "Toque para hablar" });
    await u.click(otra);
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(2));
  });

  it("'Prefiero escribir' deja el interruptor apagado", async () => {
    const u = userEvent.setup();
    render(<Arnes />);
    await u.click(hablar());
    await u.click(await screen.findByRole("button", { name: "Prefiero escribir" }));
    expect(hablar().getAttribute("aria-checked")).toBe("false");
  });

  it("apagarlo quita el botón de micrófono y pasa el foco al campo de texto", async () => {
    almacen.setItem(CLAVE_AVISO, "1");
    fetchTranscribir(200, { texto: "x" });
    const u = userEvent.setup();
    render(<Arnes />);
    await u.click(hablar());
    await u.click(await screen.findByRole("button", { name: /Grabando… toque para terminar/ }));
    await screen.findByRole("button", { name: "Toque para hablar" });
    await u.click(hablar());
    expect(hablar().getAttribute("aria-checked")).toBe("false");
    expect(screen.queryByRole("button", { name: "Toque para hablar" })).toBeNull();
    expect(document.activeElement).toBe(screen.getByLabelText("relato"));
  });

  it("si el micrófono está bloqueado, el interruptor vuelve a apagado", async () => {
    almacen.setItem(CLAVE_AVISO, "1");
    getUserMedia.mockRejectedValue(new DOMException("bloqueado", "NotAllowedError"));
    const u = userEvent.setup();
    render(<Arnes />);
    await u.click(hablar());
    await screen.findByRole("alert");
    expect(hablar().getAttribute("aria-checked")).toBe("false");
  });
});
