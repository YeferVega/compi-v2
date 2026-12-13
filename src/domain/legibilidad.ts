/**
 * Medidas de legibilidad para textos en español.
 *
 * - Índice de Flesch-Szigriszt (Szigriszt-Pazos, 1993) con la escala INFLESZ
 *   (Barrio-Cantalejo y otros, 2008):
 *     206,835 − 62,3 × (sílabas / palabras) − (palabras / frases)
 * - Largo de las oraciones (la Guía de lenguaje claro de Bogotá pide máximo 15
 *   palabras; GOV.UK pide partir las de más de 25).
 * - Palabras difíciles de una lista propia (ver docs/guia-lenguaje-claro.md).
 *
 * Ojo: una fórmula no prueba que un texto se entienda (ISO 24495-1). Sirve para
 * encontrar las frases que hay que revisar; la prueba real es con personas.
 *
 * Este archivo no importa nada para poder usarlo desde scripts de Node.
 */

export const MAX_PALABRAS_IDEAL = 15;
export const MAX_PALABRAS = 25;
export const INFLESZ_META = 65; // "bastante fácil" en la escala INFLESZ

const FUERTES = new Set(["a", "e", "o", "á", "é", "ó"]);
const DEBILES_TILDADAS = new Set(["í", "ú"]);
const VOCALES = new Set(["a", "e", "i", "o", "u", "á", "é", "í", "ó", "ú", "ü"]);

/** Cuenta sílabas de una palabra en español (aproximado, sin excepciones raras). */
export function silabas(palabra: string): number {
  const p = palabra.toLowerCase().replace(/[^a-záéíóúüñ]/g, "");
  if (!p) return /\d/.test(palabra) ? 2 : 0; // las cifras se leen como una palabra corta
  if (p === "y") return 1;

  let cuenta = 0;
  let anterior: string | null = null;
  for (let i = 0; i < p.length; i++) {
    const c = p[i] ?? "";
    // La u de que, qui, gue, gui no suena.
    if (c === "u" && (p[i - 1] === "q" || p[i - 1] === "g") && (p[i + 1] === "e" || p[i + 1] === "i" || p[i + 1] === "é" || p[i + 1] === "í")) {
      continue;
    }
    if (!VOCALES.has(c)) {
      anterior = null;
      continue;
    }
    const hiato =
      anterior !== null &&
      ((FUERTES.has(anterior) && FUERTES.has(c)) ||
        DEBILES_TILDADAS.has(anterior) ||
        DEBILES_TILDADAS.has(c));
    if (anterior === null || hiato) cuenta++;
    anterior = c;
  }
  return Math.max(cuenta, 1);
}

export function palabras(texto: string): string[] {
  return texto.match(/[\p{L}\d]+(?:[.,]\d+)*/gu) ?? [];
}

/** Parte en oraciones: punto, signo de cierre, dos puntos, punto y coma o salto de línea. */
export function oraciones(texto: string): string[] {
  return texto
    .split(/(?<=[.!?:;])\s+|\n+/)
    .map((o) => o.trim())
    .filter((o) => palabras(o).length > 0);
}

export function nivelInflesz(indice: number): string {
  if (indice < 40) return "muy difícil";
  if (indice < 55) return "algo difícil";
  if (indice < 65) return "normal";
  if (indice < 80) return "bastante fácil";
  return "muy fácil";
}

/**
 * Términos que la persona promedio no entiende. Si hay que usarlos, se
 * explican al lado la primera vez. La clave se compara sin tildes.
 */
export const PALABRAS_DIFICILES: Record<string, string> = {
  acreedor: "la persona a quien le deben",
  deudor: "la persona que debe",
  arrendador: "el dueño o quien le arrienda",
  arrendatario: "quien vive en arriendo",
  competente: "la entidad que atiende su caso",
  competencia: "qué entidad atiende el caso",
  procedibilidad: "paso obligatorio antes de demandar",
  radicar: "entregar",
  diligenciar: "llenar",
  pretensiones: "lo que usted pide",
  cuantia: "cuánto dinero está en juego",
  querella: "denuncia que solo puede poner la persona afectada",
  notificacion: "aviso oficial",
  termino: "plazo",
  allegar: "entregar",
  impetrar: "presentar",
  incoar: "iniciar",
  peticionario: "quien hace la petición",
  accionante: "quien presenta la acción",
  accionado: "contra quien se presenta la acción",
  "proceso ejecutivo": "cobro ante un juez",
  "medida de proteccion": "orden para protegerle",
  "titulo valor": "documento de deuda, como una letra o un pagaré",
  "con fundamento en": "según",
  "de conformidad con": "según",
  "en virtud de": "por",
  "a efectos de": "para",
  "llevar a cabo": "hacer",
  "dar cumplimiento": "cumplir",
};

function sinTildes(t: string): string {
  return t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

export interface Medida {
  palabras: number;
  oraciones: number;
  silabasPorPalabra: number;
  palabrasPorOracion: number;
  inflesz: number;
  nivel: string;
  oracionesLargas: { texto: string; palabras: number }[];
  dificiles: { termino: string; sugerencia: string }[];
}

export function medir(texto: string): Medida {
  const ps = palabras(texto);
  const os = oraciones(texto);
  const totalSilabas = ps.reduce((s, p) => s + silabas(p), 0);
  const nP = Math.max(ps.length, 1);
  const nO = Math.max(os.length, 1);
  const inflesz = 206.835 - 62.3 * (totalSilabas / nP) - nP / nO;
  const normal = ` ${sinTildes(texto).replace(/[^a-zñ\s]/g, " ")} `;

  return {
    palabras: ps.length,
    oraciones: os.length,
    silabasPorPalabra: totalSilabas / nP,
    palabrasPorOracion: nP / nO,
    inflesz: Math.round(inflesz * 10) / 10,
    nivel: nivelInflesz(inflesz),
    oracionesLargas: os
      .map((o) => ({ texto: o, palabras: palabras(o).length }))
      .filter((o) => o.palabras > MAX_PALABRAS_IDEAL),
    dificiles: Object.entries(PALABRAS_DIFICILES)
      // Si la explicación ya está en el texto, el término cuenta como explicado.
      .filter(([t, s]) => new RegExp(`\\s${t}(es|s)?\\s`).test(normal) && !normal.includes(sinTildes(s)))
      .map(([termino, sugerencia]) => ({ termino, sugerencia })),
  };
}

/** Meta de R12: INFLESZ de 65 o más y ninguna oración de más de 25 palabras. */
export function cumpleMeta(m: Pick<Medida, "inflesz"> & { oracionesLargas: ReadonlyArray<{ palabras: number }> }): boolean {
  return m.inflesz >= INFLESZ_META && m.oracionesLargas.every((o) => o.palabras <= MAX_PALABRAS);
}
