import "server-only";
import Firecrawl from "@mendable/firecrawl-js";
import type { FuenteContenido, ItemContenido } from "@/domain/contenido";
import {
  BASE_LEGALAPP,
  extraerUrlsTramites,
  parsearDetalleTramite,
  parsearFaq,
  parsearGlosario,
} from "@/domain/ingesta/parsear-legalapp";

type AccionScrape =
  | { type: "wait"; milliseconds: number }
  | { type: "executeJavascript"; script: string }
  | { type: "scrape" };

export interface OpcionesScrape {
  formats: "markdown"[];
  onlyMainContent: boolean;
  timeout: number;
  maxAge: number;
  waitFor?: number;
  actions?: AccionScrape[];
}

export interface DocumentoScrape {
  markdown?: string;
  actions?: Record<string, unknown>;
}

/** Lo único que se usa de Firecrawl: permite probar la fuente con un cliente falso. */
export interface ClienteScrape {
  scrape(url: string, opciones: OpcionesScrape): Promise<DocumentoScrape>;
}

export interface OpcionesLegalApp {
  /** Tope de trámites (cada uno es una página = créditos de Firecrawl). */
  readonly maxTramites?: number;
  /** Páginas del listado por petición (cada página trae 10 trámites; 3 acciones por página, límite ~50). */
  readonly paginasPorLote?: number;
  readonly maxLotes?: number;
  /** Pausa entre páginas de detalle, para no saturar el sitio del Estado. */
  readonly pausaMs?: number;
  readonly esperar?: (ms: number) => Promise<void>;
}

const URL_GLOSARIO = `${BASE_LEGALAPP}glosario-legalapp.aspx`;
const URL_FAQ = `${BASE_LEGALAPP}Preguntas-frecuentes-.aspx`;
const URL_TRAMITES = `${BASE_LEGALAPP}Tramites.aspx`;
const TIMEOUT_PAGINA = 60_000;

const dormir = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function capturasHtml(doc: DocumentoScrape): string[] {
  const scrapes = doc.actions?.scrapes;
  if (!Array.isArray(scrapes)) return [];
  return scrapes.map((s: unknown) => (typeof (s as { html?: unknown }).html === "string" ? (s as { html: string }).html : ""));
}

/**
 * El listado se pagina con JavaScript: el paginador lee `data-page` del enlace al que se hace clic.
 * Se reutiliza un enlace cambiándole ese atributo para saltar directo a la página `n`.
 */
export function scriptSaltoPagina(n: number): string {
  if (!Number.isInteger(n) || n < 1) throw new RangeError("Página inválida.");
  return `(() => { const a = document.querySelector('#tramitepagina a.page-link[data-page]'); if (!a) return 'sin-paginador'; a.setAttribute('data-page', '${n}'); a.click(); return 'ok'; })()`;
}

function accionesLote(desde: number, paginas: number): AccionScrape[] {
  const acciones: AccionScrape[] = [{ type: "wait", milliseconds: 5000 }];
  for (let p = desde; p < desde + paginas; p++) {
    acciones.push({ type: "executeJavascript", script: scriptSaltoPagina(p) }, { type: "wait", milliseconds: 3000 }, { type: "scrape" });
  }
  return acciones;
}

/** Firecrawl limita la velocidad por plan: ante un 429 se espera y se reintenta. */
const ESPERAS_429 = [20_000, 60_000];
/** Reintentos por 429 en toda la captura: un límite sostenido detiene la ingesta (costo y cortesía con el sitio). */
const PRESUPUESTO_REINTENTOS = 10;

const motivoDe = (error: unknown) => {
  const estado = typeof error === "object" && error !== null ? (error as { status?: unknown }).status : undefined;
  return typeof estado === "number" ? String(estado) : error instanceof Error ? error.name : "desconocido";
};

/** Detiene la captura entera: lo capturado hasta ahí se devuelve marcado como incompleto. */
class CapturaDetenida extends Error {
  constructor(readonly motivo: "limite_velocidad" | "listado" | "sin_paginador") {
    super(motivo);
  }
}

/** Lo que devolvió el JavaScript de cada salto; 'sin-paginador' = el sitio cambió. */
function saltosFallidos(doc: DocumentoScrape): boolean {
  const retornos = doc.actions?.javascriptReturns;
  if (!Array.isArray(retornos)) return false;
  return retornos.some((r: unknown) => (r as { value?: unknown } | null)?.value !== "ok");
}

/** FuenteContenido de LegalApp (MinJusticia): glosario, preguntas frecuentes y trámites. */
export function fuenteLegalApp(cliente: ClienteScrape, opciones: OpcionesLegalApp = {}): FuenteContenido {
  const maxTramites = opciones.maxTramites ?? 600;
  const paginasPorLote = opciones.paginasPorLote ?? 15;
  const maxLotes = opciones.maxLotes ?? 8;
  const pausaMs = opciones.pausaMs ?? 2000;
  const esperar = opciones.esperar ?? dormir;

  return {
    async capturar() {
      const items: ItemContenido[] = [];
      const fallos: string[] = [];
      const motivos: Record<string, number> = {};
      let paginas = 0;
      let reintentos = 0;

      const fallo = (url: string, motivo: string) => {
        fallos.push(url);
        motivos[motivo] = (motivos[motivo] ?? 0) + 1;
      };

      /** Una página = un intento contado; los 429 se reintentan con espera sin contar de nuevo. */
      const pedir = async (url: string, opcionesScrape: OpcionesScrape): Promise<DocumentoScrape> => {
        paginas += 1;
        for (let intento = 0; ; intento++) {
          try {
            return await cliente.scrape(url, opcionesScrape);
          } catch (error) {
            const espera = ESPERAS_429[intento];
            if (motivoDe(error) !== "429" || espera === undefined) throw error;
            if (reintentos >= PRESUPUESTO_REINTENTOS) throw new CapturaDetenida("limite_velocidad");
            reintentos += 1;
            await esperar(espera);
          }
        }
      };

      let incompleta: CapturaDetenida["motivo"] | undefined;
      try {
        for (const [url, parsear] of [
          [URL_GLOSARIO, parsearGlosario],
          [URL_FAQ, parsearFaq],
        ] as const) {
          try {
            const doc = await pedir(url, { formats: ["markdown"], onlyMainContent: false, waitFor: 3000, timeout: TIMEOUT_PAGINA, maxAge: 0 });
            const encontrados = parsear(doc.markdown ?? "", url);
            if (encontrados.length === 0) fallo(url, "sin ítems");
            items.push(...encontrados);
          } catch (error) {
            if (error instanceof CapturaDetenida) throw error;
            fallo(url, motivoDe(error));
          }
        }

        const urls: string[] = [];
        for (let lote = 0; lote < maxLotes && urls.length < maxTramites; lote++) {
          let nuevas = 0;
          if (lote > 0) await esperar(pausaMs);
          try {
            const doc = await pedir(URL_TRAMITES, {
              formats: ["markdown"],
              onlyMainContent: false,
              timeout: 3 * TIMEOUT_PAGINA,
              maxAge: 0,
              actions: accionesLote(1 + lote * paginasPorLote, paginasPorLote),
            });
            if (saltosFallidos(doc)) throw new CapturaDetenida("sin_paginador");
            for (const html of capturasHtml(doc)) {
              for (const url of extraerUrlsTramites(html)) {
                if (!urls.includes(url)) {
                  urls.push(url);
                  nuevas += 1;
                }
              }
            }
          } catch (error) {
            if (error instanceof CapturaDetenida) throw error;
            // Un lote perdido oculta hasta `paginasPorLote` páginas del listado: no se sigue con un listado cortado.
            fallo(`${URL_TRAMITES} (lote ${lote + 1})`, motivoDe(error));
            throw new CapturaDetenida("listado");
          }
          // Lote sin trámites nuevos y sin error = fin del listado.
          if (nuevas === 0) break;
        }

        for (const url of urls.slice(0, maxTramites)) {
          await esperar(pausaMs);
          try {
            const doc = await pedir(url, { formats: ["markdown"], onlyMainContent: true, waitFor: 2000, timeout: TIMEOUT_PAGINA, maxAge: 0 });
            const item = parsearDetalleTramite(doc.markdown ?? "", url);
            if (item) items.push(item);
            else fallo(url, "no es trámite");
          } catch (error) {
            if (error instanceof CapturaDetenida) throw error;
            fallo(url, motivoDe(error));
          }
        }

      } catch (error) {
        if (!(error instanceof CapturaDetenida)) throw error;
        incompleta = error.motivo;
      }

      return incompleta ? { items, fallos, paginas, motivos, incompleta } : { items, fallos, paginas, motivos };
    },
  };
}

/** Cliente real. Un reintento y tiempo máximo por petición (el listado tarda ~35 s por lote). */
export function clienteFirecrawl(apiKey: string): ClienteScrape {
  return new Firecrawl({ apiKey, timeoutMs: 240_000, maxRetries: 1 });
}
