import type { ItemContenido } from "@/domain/contenido";

/**
 * Lector del Markdown/HTML de LegalApp (MinJusticia) capturado con Firecrawl.
 * Puro y sin red: se prueba con tests/fixtures/legalapp/. Si el sitio cambia de forma,
 * estas pruebas y el mínimo de la ingesta (R9) lo detectan antes de escribir.
 */

export const FUENTE_LEGALAPP = "legalapp";
export const BASE_LEGALAPP = "https://www.minjusticia.gov.co/programas-co/LegalApp/Paginas/";

/** Páginas de navegación del sitio que no son trámites. */
const NAVEGACION = new Set(
  ["Tramites", "Inicio", "Instituciones", "Minutas", "glosario-legalapp", "Preguntas-frecuentes-"].map((p) =>
    `${BASE_LEGALAPP}${p}.aspx`.toLowerCase(),
  ),
);

const PIE = /^Ministerio de Justicia y del Derecho\s*$/m;
/** Lo que viene después del contenido: relacionadas, controles de la página (valoración, imprimir) o el pie. */
const FIN_TRAMITE = /^(Rutas Jurídicas Relacionadas|LegalApp\\?_ContenidoAdicional|Ministerio de Justicia y del Derecho)\s*$/;

/** Quita imágenes, caracteres invisibles de SharePoint y líneas vacías repetidas. */
export function limpiarMarkdown(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/[​‌‍﻿]/g, "")
    .replace(/ /g, " ")
    .replace(/\\-/g, "-")
    .split("\n")
    .map((linea) => (linea.trim() === "" ? "" : linea.trimEnd()))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function cortarPie(texto: string): string {
  const m = PIE.exec(texto);
  return m ? texto.slice(0, m.index).trim() : texto;
}

/** Ancla estable para ítems que comparten página (glosario, FAQ). */
function ancla(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function conAnclasUnicas(base: string, titulos: readonly string[]): string[] {
  const vistas = new Map<string, number>();
  return titulos.map((t) => {
    const a = ancla(t) || "item";
    const n = (vistas.get(a) ?? 0) + 1;
    vistas.set(a, n);
    return `${base}#${n === 1 ? a : `${a}-${n}`}`;
  });
}

/** Bloques "encabezado de nivel `nivel` + texto hasta el siguiente encabezado". */
function bloques(texto: string, nivel: number): { titulo: string; cuerpo: string }[] {
  const marca = new RegExp(`^#{${nivel}} (.+)$`);
  const salida: { titulo: string; lineas: string[] }[] = [];
  for (const linea of texto.split("\n")) {
    const m = marca.exec(linea);
    if (m?.[1]) salida.push({ titulo: m[1].trim(), lineas: [] });
    else if (/^#{1,6} /.test(linea)) salida.push({ titulo: "", lineas: [] }); // otro encabezado: cierra el bloque
    else salida.at(-1)?.lineas.push(linea);
  }
  return salida
    .filter((b) => b.titulo)
    .map((b) => ({ titulo: b.titulo, cuerpo: b.lineas.join("\n").trim() }))
    .filter((b) => b.cuerpo);
}

/** Página de detalle de un trámite → ítem, o null si no es un trámite (404, sin título). */
export function parsearDetalleTramite(markdown: string, url: string): ItemContenido | null {
  const lineas = limpiarMarkdown(markdown).split("\n");
  const iTitulo = lineas.findIndex((l) => l.startsWith("# "));
  if (iTitulo < 0) return null;
  const pregunta = lineas[iTitulo]!.slice(2).trim();
  if (!pregunta || /^No se encontr/i.test(pregunta)) return null;

  // Cabecera: [título corto] [(categoría)] "Contenido"
  const cabecera = lineas.slice(iTitulo + 1).filter((l) => l !== "").slice(0, 3);
  let titulo = pregunta;
  let categoria: string | null = null;
  for (const linea of cabecera) {
    if (linea === "Contenido") break;
    const enParentesis = /^\((.+)\)$/.exec(linea);
    if (enParentesis?.[1]) categoria = enParentesis[1].trim();
    else if (titulo === pregunta && !categoria) titulo = linea.trim();
  }

  const iContenido = lineas.indexOf("Contenido", iTitulo);
  const desde = iContenido >= 0 ? iContenido + 1 : iTitulo + 1;
  const iFin = lineas.findIndex((l, i) => i >= desde && FIN_TRAMITE.test(l));
  const cuerpo = lineas
    .slice(desde, iFin >= 0 ? iFin : undefined)
    .filter((l) => l !== "Contenido de la página")
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!cuerpo) return null;

  const iDonde = lineas.findIndex((l) => /^\*\*¿Dónde acudir\?\*\*/.test(l));
  const entidades: string[] = [];
  if (iDonde >= 0) {
    for (const linea of lineas.slice(iDonde + 1)) {
      // La lista viene con líneas en blanco entre ítems: termina en la primera línea con otro texto.
      if (linea.startsWith("- ")) entidades.push(linea.slice(2).trim());
      else if (linea !== "") break;
    }
  }

  return {
    fuente: FUENTE_LEGALAPP,
    fuente_url: url,
    tipo: "tramite",
    titulo: titulo.slice(0, 300),
    pregunta: pregunta.slice(0, 500),
    respuesta_md: cuerpo.slice(0, 20_000),
    entidad: entidades.length ? entidades.join(", ").slice(0, 200) : null,
    categoria: categoria?.slice(0, 100) ?? null,
  };
}

/** Glosario: un ítem por término (`#### Término` + definición). */
export function parsearGlosario(markdown: string, url: string): ItemContenido[] {
  const terminos = bloques(cortarPie(limpiarMarkdown(markdown)), 4);
  const urls = conAnclasUnicas(url, terminos.map((t) => t.titulo));
  return terminos.map((t, i) => ({
    fuente: FUENTE_LEGALAPP,
    fuente_url: urls[i]!,
    tipo: "glosario",
    titulo: t.titulo.slice(0, 300),
    pregunta: null,
    respuesta_md: t.cuerpo.slice(0, 20_000),
    entidad: null,
    categoria: null,
  }));
}

/** Preguntas frecuentes: un ítem por `### Pregunta` + respuesta. */
export function parsearFaq(markdown: string, url: string): ItemContenido[] {
  const preguntas = bloques(cortarPie(limpiarMarkdown(markdown)), 3);
  const urls = conAnclasUnicas(url, preguntas.map((p) => p.titulo));
  return preguntas.map((p, i) => ({
    fuente: FUENTE_LEGALAPP,
    fuente_url: urls[i]!,
    tipo: "faq",
    titulo: p.titulo.slice(0, 300),
    pregunta: p.titulo.slice(0, 500),
    respuesta_md: p.cuerpo.slice(0, 20_000),
    entidad: null,
    categoria: null,
  }));
}

/** HTML del listado de Trámites → URLs de detalle (únicas, en orden, sin navegación ni paginador). */
export function extraerUrlsTramites(html: string): string[] {
  const resultados = html.split('id="tramitepagina"')[0] ?? "";
  const urls = [...resultados.matchAll(/href="([^"]+)"/g)]
    .map((m) => m[1]!.replace(/&amp;/g, "&"))
    .filter(
      (u) =>
        u.startsWith(BASE_LEGALAPP) && !u.includes("#") && /\.aspx$/i.test(u) && !NAVEGACION.has(u.toLowerCase()),
    );
  return [...new Set(urls)];
}
