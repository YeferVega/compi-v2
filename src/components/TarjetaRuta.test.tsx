// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TarjetaRuta } from "@/components/TarjetaRuta";
import { textoParaLeer } from "@/domain/voz";
import { respuestaRuta } from "../../tests/respuestas-falsas";

const speak = vi.fn();
function conSintesis() {
  vi.stubGlobal("speechSynthesis", { speak, cancel: vi.fn(), getVoices: () => [] });
  vi.stubGlobal("SpeechSynthesisUtterance", class { constructor(public text: string) {} });
}
function fetchVoz(status: number) {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(status === 200 ? "mp3" : "{}", { status })));
}
beforeEach(() => speak.mockClear());
afterEach(() => vi.unstubAllGlobals());

const dibujar = (r = respuestaRuta(), extra: { relacionadas?: React.ReactNode } = {}) =>
  render(<TarjetaRuta respuesta={r} onReiniciar={() => {}} {...extra} />);

describe("TarjetaRuta: orden y origen del texto (CA53, R1)", () => {
  it("muestra las secciones en el orden de la constitución", () => {
    dibujar();
    const titulos = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(titulos).toEqual(["Vaya a", "Qué llevar y qué hacer", "Antes de demandar", "Por qué y normas", "Habla con una persona"]);
  });

  it("todo texto jurídico mostrado sale de la ruta y no se muestra el resumen del modelo", () => {
    const r = respuestaRuta();
    dibujar(r);
    const texto = document.body.textContent ?? "";
    for (const t of [r.ruta.autoridad, r.ruta.costo, ...r.ruta.pasos, ...r.ruta.documentos, r.ruta.conciliacion_texto, ...r.ruta.alternativas, r.ruta.por_que]) {
      expect(texto).toContain(t);
    }
    expect(texto).not.toContain("RESUMEN-DEL-MODELO");
  });

  it("las normas con url son enlaces y 'Ruta en revisión' sale si no está validada", () => {
    dibujar(respuestaRuta({ ruta: { validado: false } }));
    expect(screen.getByRole("link", { name: /NORMA-UNICA/ }).getAttribute("href")).toBe("https://example.org/ley-1");
    expect(screen.queryByRole("link", { name: /NORMA-SIN-ENLACE/ })).toBeNull();
    expect(screen.getByText(/Ruta en revisión/)).toBeTruthy();
  });

  it("siempre muestra 'Habla con una persona' y el aviso de orientación", () => {
    dibujar();
    expect(screen.getByRole("heading", { name: "Habla con una persona" })).toBeTruthy();
    expect(screen.getByText(/Orientación, no asesoría/)).toBeTruthy();
  });
});

describe("TarjetaRuta: urgencia (CA54, R2) y derivación (CA56, R4)", () => {
  it.each([
    ["violencia_familiar", respuestaRuta({ urgente: true, ruta: { id: "violencia_familiar", urgente: true } })],
    ["orientacion_humana", respuestaRuta({ urgente: true, derivado: true, ruta: { id: "orientacion_humana" } })],
  ])("con %s la primera sección es role=alert con 'llame al 123' y recibe el foco", (_n, r) => {
    const { container } = dibujar(r);
    const alerta = screen.getByRole("alert");
    expect(alerta.textContent).toContain("llame al 123");
    expect(container.querySelector("article")?.firstElementChild).toBe(alerta);
    expect(alerta.contains(document.activeElement)).toBe(true);
    expect(document.activeElement?.tagName).toBe("H2");
  });

  it("derivado muestra el aviso antes de las secciones y también 'Habla con una persona'", () => {
    dibujar(respuestaRuta({ derivado: true }));
    const aviso = screen.getByText(/No tenemos certeza de la entidad correcta/);
    const primeraSeccion = screen.getByRole("heading", { name: "Qué llevar y qué hacer" });
    expect(aviso.compareDocumentPosition(primeraSeccion) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Habla con una persona" })).toBeTruthy();
  });

  it("sin urgencia no hay alerta, y el foco va al h2 'Vaya a'", () => {
    dibujar();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.activeElement?.textContent).toBe("Vaya a");
  });
});

describe("TarjetaRuta: Léamelo (CA58, R13)", () => {
  it.each([501, 429, 503])("con /api/voz %i usa speechSynthesis con textoParaLeer(ruta)", async (status) => {
    conSintesis();
    fetchVoz(status);
    const r = respuestaRuta();
    dibujar(r);
    await userEvent.setup().click(screen.getByRole("button", { name: "Léamelo" }));
    await waitFor(() => expect(speak).toHaveBeenCalledTimes(1));
    expect((speak.mock.calls[0]?.[0] as { text: string }).text).toBe(textoParaLeer(r.ruta));
  });

  it("sin speechSynthesis ni voz en el servidor no aparece el botón", async () => {
    fetchVoz(501);
    dibujar();
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("button", { name: /léamelo/i })).toBeNull();
  });
});

describe("TarjetaRuta: hueco de relacionadas", () => {
  it("lo muestra antes de 'Consultar otro problema'", () => {
    dibujar(respuestaRuta(), { relacionadas: <p>FAQ-AQUI</p> });
    const faq = screen.getByText("FAQ-AQUI");
    const otro = screen.getByRole("button", { name: "Consultar otro problema" });
    expect(faq.compareDocumentPosition(otro) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
