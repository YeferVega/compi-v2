import type { Resultado } from "@/domain/orientar";
import type { Ruta } from "@/domain/rutas";

/** Campos de la ruta que ve el cliente. Lista explícita: un campo nuevo de la matriz no se expone sin querer. */
const CAMPOS_PUBLICOS = [
  "id",
  "problema",
  "autoridad",
  "por_que",
  "normas",
  "conciliacion_previa",
  "conciliacion_texto",
  "pasos",
  "documentos",
  "alternativas",
  "sitios",
  "costo",
  "derivar_a_humano_si",
  "urgente",
  "plantilla",
  "validado",
] as const satisfies ReadonlyArray<keyof Ruta>;

export type RutaPublica = Pick<Ruta, (typeof CAMPOS_PUBLICOS)[number]>;

export type RespuestaPublica =
  | Extract<Resultado, { tipo: "pregunta" }>
  | (Omit<Extract<Resultado, { tipo: "ruta" }>, "ruta"> & { readonly ruta: RutaPublica });

function rutaPublica(ruta: Ruta): RutaPublica {
  return Object.fromEntries(CAMPOS_PUBLICOS.map((c) => [c, ruta[c]])) as RutaPublica;
}

/** Lo que devuelve /api/orientar: la tarjeta sin la lógica interna del clasificador. */
export function aRespuestaPublica(resultado: Resultado): RespuestaPublica {
  if (resultado.tipo === "pregunta") return resultado;
  return { ...resultado, ruta: rutaPublica(resultado.ruta) };
}
