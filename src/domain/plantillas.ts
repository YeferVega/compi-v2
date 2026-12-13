import { z } from "zod";

/**
 * Plantillas de documentos (derecho de petición, reclamo por garantía, conciliación).
 * Puro: sin React, sin red y sin reloj. El documento se arma en el teléfono con `armarDocumento`
 * y solo contiene el texto de la plantilla y lo que escribió la persona.
 */
const IdCampo = z.string().regex(/^[a-z_]+$/);

export const CampoSchema = z.object({
  id: IdCampo,
  etiqueta: z.string().min(1),
  ayuda: z.string().min(1),
  tipo: z.enum(["texto", "texto_largo", "fecha"]),
  obligatorio: z.boolean(),
});

export const PlantillaSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]+$/),
  titulo: z.string().min(1),
  para_que: z.string().min(1),
  campos: z.array(CampoSchema).min(1),
  cuerpo: z.string().min(1),
  validada: z.boolean(),
});

export type Campo = z.infer<typeof CampoSchema>;
export type Plantilla = z.infer<typeof PlantillaSchema>;
export type Valores = Readonly<Record<string, string>>;

export type Catalogo =
  | { readonly ok: true; readonly plantillas: readonly Plantilla[] }
  | { readonly ok: false; readonly errores: readonly string[] };

const MARCADOR = /\{\{([a-z_]+)\}\}/g;

function marcadoresDe(texto: string): string[] {
  return [...texto.matchAll(MARCADOR)].map((m) => m[1] ?? "");
}

/** Valida el catálogo; si algo no cuadra devuelve el id de la plantilla y el campo. */
export function crearCatalogo(json: unknown): Catalogo {
  const forma = z.array(PlantillaSchema).safeParse(json);
  if (!forma.success) {
    return { ok: false, errores: forma.error.issues.map((i) => `Esquema: ${i.path.join(".")}: ${i.message}`) };
  }
  const errores: string[] = [];
  const vistos = new Set<string>();
  for (const p of forma.data) {
    if (vistos.has(p.id)) errores.push(`Plantilla "${p.id}": id repetido`);
    vistos.add(p.id);
    const ids = new Set(p.campos.map((c) => c.id));
    const usados = new Set(marcadoresDe(p.cuerpo));
    for (const u of usados) if (!ids.has(u)) errores.push(`Plantilla "${p.id}": el cuerpo usa {{${u}}} y no hay un campo con ese id`);
    for (const c of p.campos) if (!usados.has(c.id)) errores.push(`Plantilla "${p.id}": el campo "${c.id}" no se usa en el cuerpo`);
    if (ids.size !== p.campos.length) errores.push(`Plantilla "${p.id}": hay campos con id repetido`);
  }
  return errores.length ? { ok: false, errores } : { ok: true, plantillas: forma.data };
}

export type Documento =
  | { readonly ok: true; readonly texto: string }
  | { readonly ok: false; readonly faltan: readonly string[] };

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
] as const;

function formatoFecha(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  const mes = m ? MESES[Number(m[2]) - 1] : undefined;
  return m && mes ? `${Number(m[3])} de ${mes} de ${m[1]}` : iso;
}

/** Arma el texto. Una línea cuyos campos son todos opcionales y están vacíos se omite. */
export function armarDocumento(plantilla: Plantilla, valores: Valores): Documento {
  const limpio = (c: Campo): string => {
    const v = (valores[c.id] ?? "").trim();
    return c.tipo === "fecha" && v ? formatoFecha(v) : v;
  };
  const porId = new Map(plantilla.campos.map((c) => [c.id, c]));
  const faltan = plantilla.campos.filter((c) => c.obligatorio && !limpio(c)).map((c) => c.id);
  if (faltan.length) return { ok: false, faltan };

  const lineas: string[] = [];
  let omitida = false;
  for (const linea of plantilla.cuerpo.split("\n")) {
    // Al omitir una línea, también se omite la línea en blanco que la separaba de la siguiente.
    if (omitida && linea === "") {
      omitida = false;
      continue;
    }
    omitida = false;
    const ids = marcadoresDe(linea);
    const campos = ids.map((id) => porId.get(id)).filter((c): c is Campo => c !== undefined);
    if (campos.length > 0 && campos.every((c) => !c.obligatorio && !limpio(c))) {
      omitida = true;
      continue;
    }
    // Una sola pasada: lo que escribió la persona nunca se vuelve a leer como marcador.
    lineas.push(linea.replace(MARCADOR, (_, id: string) => {
      const c = porId.get(id);
      return c ? limpio(c) : "";
    }));
  }
  return { ok: true, texto: lineas.join("\n") };
}
