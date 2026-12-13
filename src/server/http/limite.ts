import "server-only";
import { crearLimitador, type Limitador } from "@/domain/limite";
import { errorJson } from "@/server/errores";

/**
 * IP del cliente según la plataforma; sin cabecera, una clave común para todos los anónimos.
 * Solo es confiable detrás de Vercel, que reescribe `x-real-ip` y `x-forwarded-for`: en otro
 * hosting un cliente podría inventarlas y evadir el límite.
 */
export function claveIp(request: Request): string {
  const real = request.headers.get("x-real-ip")?.trim();
  if (real) return real;
  const reenviada = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return reenviada || "desconocida";
}

export interface PoliticaHttp {
  readonly limitador: Limitador;
  /** Simultáneas por instancia; sin valor, sin tope. */
  readonly maxConcurrentes?: number;
  readonly log: (mensaje: string) => void;
}

const SIN_CACHE = { "cache-control": "no-store" };
const MENSAJE = "Hay muchas solicitudes en este momento. Intente de nuevo en un momento.";
/** Espera sugerida cuando la instancia está llena (no hay ventana que esperar). */
const REINTENTO_CONCURRENCIA_S = 5;

function demasiadas(segundos: number): Response {
  return errorJson(MENSAJE, 429, { ...SIN_CACHE, "retry-after": String(Math.max(1, Math.ceil(segundos))) });
}

/**
 * Envuelve un Route Handler con límite por IP y tope de concurrencia. Se decide antes de leer el cuerpo.
 * El log lleva solo el tipo (`limite_ip`), nunca la IP ni el contenido (R6).
 */
export function conLimite(
  handler: (request: Request) => Promise<Response>,
  { limitador, maxConcurrentes, log }: PoliticaHttp,
): (request: Request) => Promise<Response> {
  let enCurso = 0;
  return async function limitado(request) {
    // Primero la instancia llena: ese rechazo no debe gastar el cupo de la IP.
    if (maxConcurrentes !== undefined && enCurso >= maxConcurrentes) {
      log("[limite] concurrencia");
      return demasiadas(REINTENTO_CONCURRENCIA_S);
    }
    const resultado = limitador.intentar(claveIp(request));
    if (!resultado.permitido) {
      log("[limite] limite_ip");
      return demasiadas(resultado.reintentarEnMs / 1000);
    }
    enCurso += 1;
    try {
      return await handler(request);
    } finally {
      enCurso -= 1;
    }
  };
}

/** Límite por IP de `max` llamadas por minuto, con a lo sumo 10 000 IPs en memoria de esta instancia. */
export function limitePorMinuto(max: number): Limitador {
  return crearLimitador({ max, ventanaMs: 60_000, maxClaves: 10_000 }, () => Date.now());
}
