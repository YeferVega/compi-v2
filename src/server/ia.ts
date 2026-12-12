import "server-only";
import Anthropic from "@anthropic-ai/sdk";

/** Configuración compartida de la IA (clasificador, asistente y redactor). Solo en el servidor. */

export const MODELO = "claude-opus-5-5";
/** Si el modelo declina por sus filtros de seguridad, la API reintenta con otro modelo en la misma llamada. */
export const BETAS = ["server-side-fallback-2026-07-01"];

/** ANTHROPIC_API_KEY, o ORIENTA_USAR_IA=1 si las credenciales vienen de `ant auth login`. */
export function iaDisponible(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY) || process.env.ORIENTA_USAR_IA === "1";
}

let cliente: Anthropic | null = null;

export function clienteIA(): Anthropic {
  return (cliente ??= new Anthropic({ timeout: 25_000, maxRetries: 1 }));
}

/**
 * Para los registros: solo el tipo de error. Nunca el mensaje de un error genérico,
 * que podría contener el texto de la persona (R6).
 */
export function describirError(error: unknown): string {
  if (error instanceof Anthropic.APIError) return `${error.status ?? "sin estado"} ${error.name}`;
  if (error instanceof Error) return error.name;
  return "error desconocido";
}
