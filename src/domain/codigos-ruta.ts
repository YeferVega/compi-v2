/**
 * Código corto de cada ruta, para el enlace `/r/<código>`.
 * Los códigos no se parecen al id: quien vea el enlace en un teléfono no debe adivinar el problema.
 * Tabla fija: un código nunca cambia ni se reutiliza (los enlaces ya compartidos deben seguir sirviendo).
 */
const CODIGOS = {
  arriendo_vivienda: "h7k",
  deuda_me_deben: "p2m",
  alimentos: "t9c",
  convivencia_vecinos: "d5r",
  violencia_familiar: "w3n",
  consumidor_garantia: "f8j",
  posible_delito: "b6z",
  orientacion_humana: "q4v",
} as const satisfies Readonly<Record<string, string>>;

const RUTAS_POR_CODIGO: ReadonlyMap<string, string> = new Map(
  Object.entries(CODIGOS).map(([id, codigo]) => [codigo, id]),
);

export const CODIGOS_RUTA: Readonly<Record<string, string>> = CODIGOS;

/** Código de una ruta, o `undefined` si el id no está en la tabla. */
export function codigoDeRuta(id: string): string | undefined {
  return Object.hasOwn(CODIGOS, id) ? CODIGOS[id as keyof typeof CODIGOS] : undefined;
}

/** Id de la ruta de un código, o `undefined` si el código no existe. */
export function rutaDeCodigo(codigo: string): string | undefined {
  return RUTAS_POR_CODIGO.get(codigo);
}

export function todosLosCodigos(): readonly string[] {
  return [...RUTAS_POR_CODIGO.keys()];
}

/** Ruta relativa del enlace fijo de una ruta. */
export function rutaDeEnlace(codigo: string): string {
  return `/r/${codigo}`;
}
