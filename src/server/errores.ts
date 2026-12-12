import "server-only";

/**
 * Para los registros: nombre del error y, si lo trae, su estado HTTP.
 * Nunca el mensaje, que puede contener lo que dijo o escribió la persona (R6).
 */
export function tipoDeError(error: unknown): string {
  if (!(error instanceof Error)) return "error desconocido";
  const { status, code } = error as { status?: unknown; code?: unknown };
  // El código del proveedor (p. ej. model_not_found) es un identificador fijo; si no lo parece, se descarta.
  // No se usa constructor.name: en producción está minificado.
  const codigo = typeof code === "string" && /^[a-z0-9_.-]{1,64}$/i.test(code) ? ` (${code})` : "";
  return `${typeof status === "number" ? `${status} ` : ""}${error.name}${codigo}`;
}

/** Respuesta JSON de error con mensaje fijo: sin trazas ni detalles internos. */
export function errorJson(mensaje: string, status: number, encabezados?: HeadersInit): Response {
  return Response.json({ error: mensaje }, { status, headers: encabezados });
}
