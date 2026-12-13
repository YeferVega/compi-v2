import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { todosLosCodigos } from "@/domain/codigos-ruta";
import PaginaRuta, { generateStaticParams, instant, metadata } from "./page";

const props = (codigo: string): PageProps<"/r/[codigo]"> => ({
  params: Promise.resolve({ codigo }),
  searchParams: Promise.resolve({}),
});

describe("página /r/<código>", () => {
  it("permite navegación que espera (abrirla para imprimir no produce el error de 'instant')", () => {
    expect(instant).toBe(false);
  });

  it("título neutro y sin indexar", () => {
    expect(metadata.title).toBe("Compi");
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it("prerenderiza los 8 códigos", () => {
    expect(generateStaticParams()).toEqual(todosLosCodigos().map((codigo) => ({ codigo })));
  });

  it("un código que no existe da 404", async () => {
    await expect(PaginaRuta(props("zzz"))).rejects.toThrow(/404/);
    await expect(PaginaRuta(props("constructor"))).rejects.toThrow(/404/);
  });

  it("un código válido muestra la ruta sin campos de texto", async () => {
    const html = renderToStaticMarkup(await PaginaRuta(props("d5r")));
    expect(html).toContain("<h1");
    expect(html).not.toMatch(/<textarea|<input[^>]*type="text"/);
  });
});
