import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { BASE_LEGALAPP } from "@/domain/ingesta/parsear-legalapp";
import { type ClienteScrape, type DocumentoScrape, type OpcionesScrape, fuenteLegalApp, scriptSaltoPagina } from "@/server/firecrawl";

const fixture = (n: string) => readFileSync(`tests/fixtures/legalapp/${n}`, "utf8");
const URL_GLOSARIO = `${BASE_LEGALAPP}glosario-legalapp.aspx`;
const URL_FAQ = `${BASE_LEGALAPP}Preguntas-frecuentes-.aspx`;
const URL_TRAMITES = `${BASE_LEGALAPP}Tramites.aspx`;
const tramite = (n: number) => `${BASE_LEGALAPP}Tramite-${n}.aspx`;

/** HTML de una página del listado con 10 trámites a partir de `desde`. */
const paginaListado = (desde: number, total: number) =>
  Array.from({ length: Math.max(0, Math.min(10, total - desde)) }, (_, i) => `<a href="${tramite(desde + i)}">t</a>`).join("") +
  '<div id="tramitepagina"></div>';

/** Cliente falso: el listado tiene `total` trámites; cada lote devuelve las páginas pedidas. */
function clienteFalso(total: number, fallar: Set<string> = new Set()) {
  const scrape = vi.fn(async (url: string, opciones: OpcionesScrape): Promise<DocumentoScrape> => {
    if (fallar.has(url)) throw Object.assign(new Error("caído"), { status: 500 });
    if (url === URL_GLOSARIO) return { markdown: fixture("glosario.md") };
    if (url === URL_FAQ) return { markdown: fixture("faq.md") };
    if (url === URL_TRAMITES) {
      // Cada captura corresponde a la última página a la que saltó el JavaScript.
      let pagina = 1;
      const html: string[] = [];
      for (const accion of opciones.actions ?? []) {
        if (accion.type === "executeJavascript") pagina = Number(/'(\d+)'/.exec(accion.script)?.[1]);
        if (accion.type === "scrape") html.push(paginaListado((pagina - 1) * 10, total));
      }
      return { actions: { scrapes: html.map((h) => ({ html: h })) } };
    }
    return { markdown: fixture("detalle-vecino.md") };
  });
  return { scrape } satisfies ClienteScrape;
}

const sinPausa = async () => {};

describe("fuenteLegalApp", () => {
  it("captura glosario, FAQ y el detalle de cada trámite del listado", async () => {
    const cliente = clienteFalso(25);
    const { items, fallos } = await fuenteLegalApp(cliente, { esperar: sinPausa }).capturar();
    const tipos = items.map((i) => (i as { tipo: string }).tipo);
    expect(tipos.filter((t) => t === "glosario").length).toBeGreaterThan(200);
    expect(tipos.filter((t) => t === "faq")).toHaveLength(7);
    expect(tipos.filter((t) => t === "tramite")).toHaveLength(25);
    expect(fallos).toEqual([]);
    expect(items.find((i) => (i as { fuente_url: string }).fuente_url === tramite(0))).toBeTruthy();
  });

  it("recorre el listado por lotes y para cuando un lote no trae trámites nuevos", async () => {
    const cliente = clienteFalso(25);
    await fuenteLegalApp(cliente, { esperar: sinPausa, paginasPorLote: 2 }).capturar();
    const lotes = cliente.scrape.mock.calls.filter(([url]) => url === URL_TRAMITES);
    // 25 trámites = 3 páginas: lotes de 2 páginas → [1-2], [3-4 (solo 5 nuevos)], [5-6 (vacío) → para]
    expect(lotes).toHaveLength(3);
  });

  it("respeta el máximo de trámites (controla el gasto de créditos)", async () => {
    const cliente = clienteFalso(500);
    const { items } = await fuenteLegalApp(cliente, { esperar: sinPausa, maxTramites: 12 }).capturar();
    expect(items.filter((i) => (i as { tipo: string }).tipo === "tramite")).toHaveLength(12);
    const detalles = cliente.scrape.mock.calls.filter(([url]) => url.startsWith(`${BASE_LEGALAPP}Tramite-`));
    expect(detalles).toHaveLength(12);
  });

  it("una página que falla se informa y no detiene el resto", async () => {
    const cliente = clienteFalso(5, new Set([tramite(2), URL_FAQ]));
    const { items, fallos } = await fuenteLegalApp(cliente, { esperar: sinPausa }).capturar();
    expect(fallos).toEqual([URL_FAQ, tramite(2)]);
    expect(items.filter((i) => (i as { tipo: string }).tipo === "tramite")).toHaveLength(4);
  });

  it("una página de detalle que no es un trámite cuenta como fallo", async () => {
    const cliente = clienteFalso(1);
    cliente.scrape.mockImplementation(async (url: string) => {
      if (url === URL_TRAMITES) return { actions: { scrapes: [{ html: paginaListado(0, 1) }] } };
      if (url === tramite(0)) return { markdown: "# No se encontró la página" };
      return { markdown: "" };
    });
    const { fallos } = await fuenteLegalApp(cliente, { esperar: sinPausa }).capturar();
    expect(fallos).toContain(tramite(0));
  });

  it("espera entre páginas de detalle (no satura el sitio del Estado)", async () => {
    const esperar = vi.fn(async () => {});
    await fuenteLegalApp(clienteFalso(3), { esperar, pausaMs: 1500 }).capturar();
    expect(esperar).toHaveBeenCalledWith(1500);
    expect(esperar.mock.calls.length).toBeGreaterThanOrEqual(3);
  });

  it("también espera entre lotes del listado", async () => {
    const esperar = vi.fn(async () => {});
    const cliente = clienteFalso(25);
    await fuenteLegalApp(cliente, { esperar, pausaMs: 1500, paginasPorLote: 2 }).capturar();
    // 3 lotes del listado (pausa antes del 2.º y del 3.º) + 25 páginas de detalle
    expect(esperar).toHaveBeenCalledTimes(2 + 25);
  });

  it("el listado salta a cada página con JavaScript (sin cadenas de clics que superen el límite de acciones)", async () => {
    const cliente = clienteFalso(500);
    await fuenteLegalApp(cliente, { esperar: sinPausa, maxTramites: 300 }).capturar();
    const lotes = cliente.scrape.mock.calls.filter(([url]) => url === URL_TRAMITES);
    for (const [, opciones] of lotes) expect(opciones.actions?.length ?? 0).toBeLessThanOrEqual(50);
    expect(lotes[1]?.[1].actions?.find((a) => a.type === "executeJavascript")).toEqual({
      type: "executeJavascript",
      script: scriptSaltoPagina(16),
    });
  });

  it("reintenta con espera cuando Firecrawl limita la velocidad (429)", async () => {
    const cliente = clienteFalso(1);
    let intentos = 0;
    const original = cliente.scrape.getMockImplementation()!;
    cliente.scrape.mockImplementation(async (url, opciones) => {
      if (url === tramite(0) && ++intentos < 3) throw Object.assign(new Error("lento"), { status: 429 });
      return original(url, opciones);
    });
    const esperar = vi.fn(async () => {});
    const { fallos } = await fuenteLegalApp(cliente, { esperar, pausaMs: 0 }).capturar();
    expect(fallos).toEqual([]);
    expect(intentos).toBe(3);
    expect(esperar).toHaveBeenCalledWith(expect.any(Number));
  });

  it("informa páginas pedidas y motivos de fallo (sin texto del sitio)", async () => {
    const cliente = clienteFalso(3, new Set([tramite(1)]));
    const original = cliente.scrape.getMockImplementation()!;
    cliente.scrape.mockImplementation(async (url, opciones) => {
      if (url === tramite(2)) throw Object.assign(new Error("lento"), { status: 429 });
      return original(url, opciones);
    });
    const captura = await fuenteLegalApp(cliente, { esperar: sinPausa }).capturar();
    expect(captura.fallos).toEqual([tramite(1), tramite(2)]);
    expect(captura.motivos).toEqual({ "500": 1, "429": 1 });
    // glosario + FAQ + 2 lotes del listado (el 2.º, vacío, marca el final) + 3 detalles; los reintentos no cuentan
    expect(captura.paginas).toBe(7);
  });

  it("un tercer 429 seguido deja la página como fallo, tras esperar 20 s y 60 s", async () => {
    const cliente = clienteFalso(1);
    const original = cliente.scrape.getMockImplementation()!;
    cliente.scrape.mockImplementation(async (url, opciones) => {
      if (url === tramite(0)) throw Object.assign(new Error("lento"), { status: 429 });
      return original(url, opciones);
    });
    const esperar = vi.fn(async () => {});
    const captura = await fuenteLegalApp(cliente, { esperar, pausaMs: 0 }).capturar();
    expect(captura.fallos).toEqual([tramite(0)]);
    expect(captura.motivos).toEqual({ "429": 1 });
    expect(cliente.scrape.mock.calls.filter(([u]) => u === tramite(0))).toHaveLength(3);
    expect(esperar).toHaveBeenCalledWith(20_000);
    expect(esperar).toHaveBeenCalledWith(60_000);
  });

  it("no reintenta otros errores (un 500 = una sola llamada)", async () => {
    const cliente = clienteFalso(1, new Set([tramite(0)]));
    await fuenteLegalApp(cliente, { esperar: sinPausa }).capturar();
    expect(cliente.scrape.mock.calls.filter(([u]) => u === tramite(0))).toHaveLength(1);
  });

  it("con el presupuesto global de reintentos agotado, se detiene y marca la captura incompleta", async () => {
    const cliente = clienteFalso(30);
    const original = cliente.scrape.getMockImplementation()!;
    cliente.scrape.mockImplementation(async (url, opciones) => {
      if (url.includes("Tramite-")) throw Object.assign(new Error("lento"), { status: 429 });
      return original(url, opciones);
    });
    const captura = await fuenteLegalApp(cliente, { esperar: sinPausa }).capturar();
    expect(captura.incompleta).toBe("limite_velocidad");
    // 10 reintentos como máximo: no se piden los 30 detalles × 3 intentos
    const detalles = cliente.scrape.mock.calls.filter(([u]) => u.includes("Tramite-")).length;
    expect(detalles).toBeLessThanOrEqual(30 + 10);
    expect(detalles).toBeLessThan(30);
  });

  it("si falla un lote del listado, marca la captura incompleta y no pide detalles", async () => {
    const cliente = clienteFalso(25, new Set([URL_TRAMITES]));
    const captura = await fuenteLegalApp(cliente, { esperar: sinPausa }).capturar();
    expect(captura.incompleta).toBe("listado");
    expect(cliente.scrape.mock.calls.some(([u]) => u.includes("Tramite-"))).toBe(false);
  });

  it("si el paginador no aparece (el sitio cambió), marca la captura incompleta", async () => {
    const cliente = clienteFalso(25);
    const original = cliente.scrape.getMockImplementation()!;
    cliente.scrape.mockImplementation(async (url, opciones) => {
      const doc = await original(url, opciones);
      if (url !== URL_TRAMITES) return doc;
      return { actions: { ...doc.actions, javascriptReturns: [{ type: "string", value: "sin-paginador" }] } };
    });
    const captura = await fuenteLegalApp(cliente, { esperar: sinPausa }).capturar();
    expect(captura.incompleta).toBe("sin_paginador");
  });

  it("scriptSaltoPagina solo acepta enteros positivos", () => {
    expect(() => scriptSaltoPagina(0)).toThrow();
    expect(() => scriptSaltoPagina(1.5)).toThrow();
    expect(() => scriptSaltoPagina(Number.NaN)).toThrow();
    expect(scriptSaltoPagina(3)).toContain("'3'");
  });

  it("pide Markdown sin caché y con tiempo máximo en cada página", async () => {
    const cliente = clienteFalso(1);
    await fuenteLegalApp(cliente, { esperar: sinPausa }).capturar();
    for (const [, opciones] of cliente.scrape.mock.calls) {
      expect(opciones).toMatchObject({ maxAge: 0, timeout: expect.any(Number) });
    }
  });
});
