// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AVISO_DERIVACION, HABLA_CON_PERSONA } from "@/components/contenido-fijo";
import { textoParaLeer } from "@/domain/voz";
import { AlmacenFalso } from "../../../tests/almacen-falso";
import { respuestaRuta } from "../../../tests/respuestas-falsas";
import { Marco } from "./Marco";
import { PantallaRemision } from "./PantallaRemision";
import { PantallaTarjeta, PieTarjeta } from "./PantallaTarjeta";

const speak = vi.fn();
function conSintesis() {
  vi.stubGlobal("speechSynthesis", { speak, cancel: vi.fn(), getVoices: () => [] });
  vi.stubGlobal("SpeechSynthesisUtterance", class { constructor(public text: string) {} });
}
function fetchVoz(status: number) {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(status === 200 ? "mp3" : "{}", { status })));
}
beforeEach(() => {
  speak.mockClear();
  vi.stubGlobal("localStorage", new AlmacenFalso());
});
afterEach(() => vi.unstubAllGlobals());

const dibujar = (r = respuestaRuta(), extra: { relacionadas?: React.ReactNode } = {}) =>
  render(
    <Marco pie={<PieTarjeta onReiniciar={() => {}} />}>
      <PantallaTarjeta tituloRef={createRef()} respuesta={r} {...extra} />
    </Marco>,
  );
const posicion = (a: Node, b: Node) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING;

describe("Tarjeta: orden y origen del texto (CA53, R1)", () => {
  it("muestra las secciones en el orden de la constitución, también dentro de los desplegables", () => {
    dibujar();
    const orden = ["Vaya a", "Qué llevar y qué hacer", "Antes de demandar", "Por qué y normas", "Habla con una persona", "Orientación, no asesoría"];
    const nodos = orden.map((t) => screen.getByText((c, el) => el?.children.length === 0 || el?.tagName === "H2" ? c.includes(t) : false, { selector: "h2, summary span, p" }));
    for (let i = 1; i < nodos.length; i++) expect(posicion(nodos[i - 1]!, nodos[i]!), orden[i]).toBeTruthy();
  });

  it("sin urgencia no hay alerta en la pantalla", () => {
    dibujar();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("el h1 es la autoridad de la ruta, con su costo", () => {
    const r = respuestaRuta();
    dibujar(r);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(r.ruta.autoridad);
    expect(screen.getByText(r.ruta.costo)).toBeTruthy();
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

  it("los documentos se marcan en memoria y 'conciliación' se resalta", async () => {
    dibujar(respuestaRuta({ ruta: { conciliacion_texto: "Haga una conciliación antes." } }));
    const caja = screen.getByRole("checkbox", { name: /DOCUMENTO-UNICO/ }) as HTMLInputElement;
    await userEvent.setup().click(caja);
    expect(caja.checked).toBe(true);
    expect(document.querySelector("mark")?.textContent).toBe("conciliación");
  });

  it("las normas con url son enlaces y 'Ruta en revisión' sale si no está validada", () => {
    dibujar(respuestaRuta({ ruta: { validado: false } }));
    expect(screen.getByRole("link", { name: /NORMA-UNICA/, hidden: true }).getAttribute("href")).toBe("https://example.org/ley-1");
    expect(screen.queryByRole("link", { name: /NORMA-SIN-ENLACE/, hidden: true })).toBeNull();
    expect(screen.getByText(/Ruta en revisión/)).toBeTruthy();
  });

  it("'Habla con una persona' está abierto solo si la ruta no está validada", () => {
    const { unmount } = dibujar(respuestaRuta({ ruta: { validado: true } }));
    expect(screen.getByText(HABLA_CON_PERSONA.titulo).closest("details")?.open).toBe(false);
    unmount();
    dibujar(respuestaRuta({ ruta: { validado: false } }));
    expect(screen.getByText(HABLA_CON_PERSONA.titulo).closest("details")?.open).toBe(true);
  });

  it("siempre muestra 'Habla con una persona' y el aviso de orientación", () => {
    dibujar();
    expect(screen.getByText("Habla con una persona")).toBeTruthy();
    expect(screen.getByText(/Orientación, no asesoría/)).toBeTruthy();
  });

  it("CA80: todo texto fijo de la tarjeta viene de contenido-fijo (nada inventado)", () => {
    dibujar();
    expect(document.body.textContent).toContain(HABLA_CON_PERSONA.texto);
  });
});

describe("Remisión (CA56, R4)", () => {
  const remision = (r = respuestaRuta({ derivado: true })) =>
    render(
      <Marco pie={<PieTarjeta onReiniciar={() => {}} />}>
        <PantallaRemision tituloRef={createRef()} respuesta={r} />
      </Marco>,
    );

  it("derivado muestra el aviso antes de las secciones y también 'Habla con una persona'", () => {
    remision();
    const aviso = screen.getByText(/No tenemos certeza de la entidad correcta/);
    const primeraSeccion = screen.getByRole("heading", { name: "Qué llevar y qué hacer" });
    expect(posicion(aviso, primeraSeccion)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Habla con una persona" })).toBeTruthy();
    expect(screen.getByText(AVISO_DERIVACION)).toBeTruthy();
  });

  it("CA56: el aviso 'No tenemos certeza…' va antes de las opciones de 'Habla con una persona'", () => {
    remision();
    const aviso = screen.getByText(/No tenemos certeza/);
    for (const o of HABLA_CON_PERSONA.opciones) expect(posicion(aviso, screen.getByText(o.nombre))).toBeTruthy();
  });

  it("tiene un h1 'Una persona puede ayudarle gratis' y el contenido de la ruta", () => {
    const r = respuestaRuta({ derivado: true });
    remision(r);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Una persona puede ayudarle gratis");
    for (const t of [r.ruta.autoridad, ...r.ruta.pasos]) expect(document.body.textContent).toContain(t);
  });
});

describe("Léamelo (CA58, R13)", () => {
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

describe("hueco de relacionadas", () => {
  it("lo muestra antes de 'Consultar otro problema'", () => {
    dibujar(respuestaRuta(), { relacionadas: <p>FAQ-AQUI</p> });
    const faq = screen.getByText("FAQ-AQUI");
    const otro = within(document.querySelector("footer")!).getByRole("button", { name: "Consultar otro problema" });
    expect(posicion(faq, otro)).toBeTruthy();
  });
});
