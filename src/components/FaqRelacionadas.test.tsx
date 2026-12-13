// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FaqRelacionadas } from "@/components/FaqRelacionadas";

const item = (cambios: Record<string, unknown> = {}) => ({
  fuente_url: "https://www.minjusticia.gov.co/legalapp/deposito",
  tipo: "tramite",
  titulo: "Recuperar el depósito",
  pregunta: null,
  respuesta_md: "Pida la devolución **por escrito**.",
  entidad: null,
  categoria: null,
  fecha_captura: "2026-12-12T12:00:00.000Z",
  puntaje: 0.9,
  ...cambios,
});

function fetchFalso(respuesta: Response | Error) {
  const f = vi.fn(async () => {
    if (respuesta instanceof Error) throw respuesta;
    return respuesta.clone();
  });
  vi.stubGlobal("fetch", f);
  return f;
}

const json = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status });

describe("FaqRelacionadas", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("pide /api/faq con la consulta y pinta el mejor ítem con fuente y fecha", async () => {
    const f = fetchFalso(json({ coincidencia: { mejor: item(), alternativas: [item({ titulo: "Otra", fuente_url: "https://x.gov.co/o" })] } }));
    render(<FaqRelacionadas consulta="Depósito de arriendo" />);
    expect(await screen.findByText("Recuperar el depósito")).toBeTruthy();
    expect((f.mock.calls as unknown as string[][])[0]?.[0]).toBe("/api/faq?q=Dep%C3%B3sito%20de%20arriendo");
    expect(screen.getByText("por escrito").tagName).toBe("STRONG");
    expect(screen.getByText(/Actualizado en la fuente el 12 de diciembre de 2026/)).toBeTruthy();
    const fuente = screen.getByRole("link", { name: /Ver en LegalApp/ });
    expect(fuente.getAttribute("href")).toBe("https://www.minjusticia.gov.co/legalapp/deposito");
    expect(fuente.getAttribute("rel")).toBe("noopener noreferrer");
    expect(screen.getByText("Otra")).toBeTruthy();
  });

  it("CA39: un respuesta_md hostil no crea script, img ni enlaces que no sean https", async () => {
    const hostil = [
      "<script>window.hackeado = 1</script>",
      '<img src=x onerror="window.hackeado = 2">',
      "[js](javascript:alert(1))",
      "[http](http://ejemplo.com/a)",
      "![imagen](https://ejemplo.com/i.png)",
      "[seguro](https://ejemplo.com/ok)",
    ].join("\n\n");
    fetchFalso(json({ coincidencia: { mejor: item({ respuesta_md: hostil }), alternativas: [] } }));
    const { container } = render(<FaqRelacionadas consulta="deposito" />);
    await screen.findByText("Recuperar el depósito");
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("[onerror]")).toBeNull();
    expect((window as unknown as { hackeado?: number }).hackeado).toBeUndefined();
    const enlaces = [...container.querySelectorAll("a")];
    for (const a of enlaces) {
      expect(a.getAttribute("href")).toMatch(/^https:\/\//);
      expect(a.getAttribute("rel")).toBe("noopener noreferrer");
    }
    expect(enlaces.some((a) => a.getAttribute("href") === "https://ejemplo.com/ok")).toBe(true);
    // El texto del enlace malo se ve, pero sin enlace.
    expect(screen.getByText("http")).toBeTruthy();
    expect(container.innerHTML).not.toMatch(/javascript:|http:\/\//);
  });

  it("CA39: una fuente_url que no es https no se enlaza", async () => {
    fetchFalso(json({ coincidencia: { mejor: item({ fuente_url: "javascript:alert(1)" }), alternativas: [] } }));
    const { container } = render(<FaqRelacionadas consulta="deposito" />);
    await screen.findByText("Recuperar el depósito");
    expect(container.innerHTML).not.toContain("javascript:");
  });

  it.each([
    ["501", () => json({ error: "x" }, 501)],
    ["503", () => json({ error: "x" }, 503)],
    ["coincidencia null", () => json({ coincidencia: null })],
    ["cuerpo inválido", () => new Response("no es json", { status: 200 })],
    ["fallo de red", () => new Error("sin red")],
  ])("CA40: %s → no pinta nada", async (_n, hacer) => {
    const f = fetchFalso(hacer());
    const { container } = render(<FaqRelacionadas consulta="deposito" />);
    await waitFor(() => expect(f).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 20));
    expect(container.innerHTML).toBe("");
  });

  it("no consulta si la consulta está vacía", () => {
    const f = fetchFalso(json({ coincidencia: null }));
    const { container } = render(<FaqRelacionadas consulta="  " />);
    expect(f).not.toHaveBeenCalled();
    expect(container.innerHTML).toBe("");
  });
});
