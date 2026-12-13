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
  | { type: "click"; selector: string }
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
  /** Páginas del listado por petición (cada página trae 10 trámites). */
  readonly paginasPorLote?: number;
  readonly maxLotes?: number;
  /** Pausa entre páginas de detalle, para no saturar el sitio del Estado. */
  readonly pausaMs?: number;
  readonly esperar?: (ms: number) => Promise<void>;
}

const URL_GLOSARIO = `${BASE_LEGALAPP}glosario-legalapp.aspx`;
const URL_FAQ = `${BASE_LEGALAPP}Preguntas-frecuentes-.aspx`;
const URL_TRAMITES = `${BASE_LEGALAPP}Tramites.aspx`;
/** El último enlace del paginador es "Siguiente". */
const SIGUIENTE = "#tramitepagina li:last-child a.page-link";
const TIMEOUT_PAGINA = 60_000;

const dormir = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function capturasHtml(doc: DocumentoScrape): string[] {
  const scrapes = doc.actions?.scrapes;
  if (!Array.isArray(scrapes)) return [];
  return scrapes.map((s: unknown) => (typeof (s as { html?: unknown }).html === "string" ? (s as { html: string }).html : ""));
}

/** El listado de trámites se pagina con JavaScript: cada lote hace clic en "Siguiente" y captura cada página. */
function accionesLote(lote: number, paginas: number): AccionScrape[] {
  const acciones: AccionScrape[] = [{ type: "wait", milliseconds: 5000 }];
  for (let i = 0; i < lote * paginas; i++) acciones.push({ type: "click", selector: SIGUIENTE }, { type: "wait", milliseconds: 1500 });
  acciones.push({ type: "scrape" });
  for (let i = 1; i < paginas; i++) {
    acciones.push({ type: "click", selector: SIGUIENTE }, { type: "wait", milliseconds: 2500 }, { type: "scrape" });
  }
  return acciones;
}

/** FuenteContenido de LegalApp (MinJusticia): glosario, preguntas frecuentes y trámites. */
export function fuenteLegalApp(cliente: ClienteScrape, opciones: OpcionesLegalApp = {}): FuenteContenido {
  const maxTramites = opciones.maxTramites ?? 600;
  const paginasPorLote = opciones.paginasPorLote ?? 10;
  const maxLotes = opciones.maxLotes ?? 8;
  const pausaMs = opciones.pausaMs ?? 1000;
  const esperar = opciones.esperar ?? dormir;

  return {
    async capturar() {
      const items: ItemContenido[] = [];
      const fallos: string[] = [];

      for (const [url, parsear] of [
        [URL_GLOSARIO, parsearGlosario],
        [URL_FAQ, parsearFaq],
      ] as const) {
        try {
          const doc = await cliente.scrape(url, { formats: ["markdown"], onlyMainContent: false, waitFor: 3000, timeout: TIMEOUT_PAGINA, maxAge: 0 });
          const encontrados = parsear(doc.markdown ?? "", url);
          if (encontrados.length === 0) fallos.push(url);
          items.push(...encontrados);
        } catch {
          fallos.push(url);
        }
      }

      const urls: string[] = [];
      for (let lote = 0; lote < maxLotes && urls.length < maxTramites; lote++) {
        let nuevas = 0;
        if (lote > 0) await esperar(pausaMs);
        try {
          const doc = await cliente.scrape(URL_TRAMITES, {
            formats: ["markdown"],
            onlyMainContent: false,
            timeout: 3 * TIMEOUT_PAGINA,
            maxAge: 0,
            actions: accionesLote(lote, paginasPorLote),
          });
          for (const html of capturasHtml(doc)) {
            for (const url of extraerUrlsTramites(html)) {
              if (!urls.includes(url)) {
                urls.push(url);
                nuevas += 1;
              }
            }
          }
        } catch {
          fallos.push(`${URL_TRAMITES} (lote ${lote + 1})`);
        }
        if (nuevas === 0) break;
      }

      for (const url of urls.slice(0, maxTramites)) {
        await esperar(pausaMs);
        try {
          const doc = await cliente.scrape(url, { formats: ["markdown"], onlyMainContent: true, waitFor: 2000, timeout: TIMEOUT_PAGINA, maxAge: 0 });
          const item = parsearDetalleTramite(doc.markdown ?? "", url);
          if (item) items.push(item);
          else fallos.push(url);
        } catch {
          fallos.push(url);
        }
      }

      return { items, fallos };
    },
  };
}

/** Cliente real. Un reintento y tiempo máximo por petición (el listado tarda ~35 s por lote). */
export function clienteFirecrawl(apiKey: string): ClienteScrape {
  return new Firecrawl({ apiKey, timeoutMs: 240_000, maxRetries: 1 });
}
