import {
  type ContenidoRepositorio,
  type FuenteContenido,
  type ItemContenido,
  type ItemGuardado,
  ItemContenidoSchema,
  textoCanonico,
} from "@/domain/contenido";

/** R9: con menos ítems válidos que esto, la captura se considera rota. [config] */
export const MINIMO_ITEMS = 5;
/** R9: si falla una parte mayor de las páginas, el formato del sitio probablemente cambió. [config] */
export const MAXIMO_FALLOS = 0.2;

export interface DependenciasIngesta {
  readonly fuente: FuenteContenido;
  readonly repositorio: ContenidoRepositorio;
  readonly reloj: () => Date;
  /** Hash estable del texto canónico (sha256 en el servidor). */
  readonly hashear: (texto: string) => string;
  readonly minimo?: number;
}

export interface ResumenIngesta {
  readonly nuevos: number;
  readonly cambiados: number;
  readonly iguales: number;
  /** Están guardados pero no salieron en esta captura. No se borran. */
  readonly ausentes: number;
  readonly invalidos: number;
  readonly duplicados: number;
  readonly fallos: number;
}

export type ResultadoIngesta =
  | { readonly ok: true; readonly escrito: boolean; readonly resumen: ResumenIngesta }
  | { readonly ok: false; readonly error: "pocos_items"; readonly encontrados: number; readonly minimo: number }
  | { readonly ok: false; readonly error: "muchos_fallos"; readonly fallos: number; readonly intentos: number }
  | { readonly ok: false; readonly error: "captura_incompleta"; readonly motivo: string };

/**
 * Captura → valida → deduplica → compara hashes → guarda solo lo nuevo o cambiado.
 * Idempotente y no destructiva (R9). Con `escribir: false` solo informa.
 */
export async function ingerir(deps: DependenciasIngesta, opciones: { escribir: boolean }): Promise<ResultadoIngesta> {
  const minimo = deps.minimo ?? MINIMO_ITEMS;
  const captura = await deps.fuente.capturar();
  // Una captura cortada a mitad haría pasar por "ausentes" lo que no se alcanzó a leer: no se escribe.
  if (captura.incompleta) return { ok: false, error: "captura_incompleta", motivo: captura.incompleta };

  const validos: ItemContenido[] = [];
  let invalidos = 0;
  for (const crudo of captura.items) {
    const r = ItemContenidoSchema.safeParse(crudo);
    if (r.success) validos.push(r.data);
    else invalidos += 1;
  }

  const porUrl = new Map<string, ItemContenido>();
  for (const item of validos) if (!porUrl.has(item.fuente_url)) porUrl.set(item.fuente_url, item);
  const duplicados = validos.length - porUrl.size;

  if (porUrl.size < minimo) return { ok: false, error: "pocos_items", encontrados: porUrl.size, minimo };

  // Un cambio de formato en una sola sección (p. ej. los trámites) no baja del mínimo global,
  // pero sí dispara los fallos: se aborta antes de sobrescribir con contenido degradado.
  // Se mide sobre páginas, no ítems: el glosario trae cientos de ítems en una sola página.
  const intentos = captura.paginas ?? captura.items.length + captura.fallos.length;
  if (captura.fallos.length / intentos > MAXIMO_FALLOS) {
    return { ok: false, error: "muchos_fallos", fallos: captura.fallos.length, intentos };
  }

  const fecha = deps.reloj();
  const fuentes = new Set([...porUrl.values()].map((i) => i.fuente));
  const existentes = new Map<string, string>();
  for (const f of fuentes) for (const [url, hash] of await deps.repositorio.hashes(f)) existentes.set(url, hash);

  const aGuardar: ItemGuardado[] = [];
  let nuevos = 0;
  let cambiados = 0;
  let iguales = 0;
  for (const item of porUrl.values()) {
    const hash = deps.hashear(textoCanonico(item));
    const anterior = existentes.get(item.fuente_url);
    if (anterior === hash) {
      iguales += 1;
      continue;
    }
    if (anterior === undefined) nuevos += 1;
    else cambiados += 1;
    aGuardar.push({ ...item, hash, fecha_captura: fecha });
  }
  const ausentes = [...existentes.keys()].filter((url) => !porUrl.has(url)).length;

  const escrito = opciones.escribir && aGuardar.length > 0;
  if (escrito) await deps.repositorio.guardar(aGuardar);

  return {
    ok: true,
    escrito,
    resumen: { nuevos, cambiados, iguales, ausentes, invalidos, duplicados, fallos: captura.fallos.length },
  };
}
