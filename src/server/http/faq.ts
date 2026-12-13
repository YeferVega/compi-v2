import "server-only";
import { z } from "zod";
import { elegir, prepararConsulta, type FaqRepositorio } from "@/domain/faq/match";
import { errorJson, tipoDeError } from "@/server/errores";

export const MIN_Q = 2;
export const MAX_Q = 200;

/** Calibrado contra Neon (924 ítems): pertinentes 0.62–0.79, impertinentes ≤ 0.58. Ver features/faq-busqueda.md. [config] */
export const UMBRAL_FAQ_POR_DEFECTO = 0.6;

/** Umbral desde FAQ_UMBRAL (0..1); si falta o es inválido, el valor calibrado. */
export function umbralFaq(valor: string | undefined): number {
  const r = z.coerce.number().min(0).max(1).safeParse(valor || UMBRAL_FAQ_POR_DEFECTO);
  return r.success ? r.data : UMBRAL_FAQ_POR_DEFECTO;
}

export interface DependenciasFaq {
  /** null si no hay base de datos configurada (sin DATABASE_URL). */
  readonly repositorio: () => FaqRepositorio | null;
  /** true si la conexión es de solo lectura (lo contrario de `puedeEscribir`). */
  readonly soloLectura: () => Promise<boolean>;
  readonly umbral: number;
  /** Solo recibe mensajes fijos y el tipo de error, nunca `q` (R6). */
  readonly log: (mensaje: string) => void;
  readonly timeoutMs?: number;
}

const SIN_CACHE = { "cache-control": "no-store" };

class TiempoAgotado extends Error {
  override name = "TimeoutError";
}

function conPlazo<T>(trabajo: Promise<T>, ms: number): Promise<T> {
  const senal = AbortSignal.timeout(ms);
  return new Promise<T>((resolve, reject) => {
    const alAgotar = () => reject(new TiempoAgotado());
    senal.addEventListener("abort", alAgotar, { once: true });
    trabajo.then(resolve, reject);
  });
}

/**
 * Busca en el contenido de LegalApp (R10, R11). Es un complemento de la ruta validada:
 * no recibe ni devuelve nada que decida la autoridad, y no escribe nunca (R6: sin registrar `q`).
 */
export function crearGetFaq({ repositorio, soloLectura, umbral, log, timeoutMs = 3000 }: DependenciasFaq) {
  // Solo se memoriza una verificación segura; un "no" o un error se vuelve a comprobar.
  let verificada = false;

  return async function GET(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const valores = url.searchParams.getAll("q");
    if (valores.length !== 1 || [...url.searchParams.keys()].length !== 1) {
      return errorJson("Falta el parámetro 'q' o hay parámetros de más.", 400, SIN_CACHE);
    }
    const q = (valores[0] ?? "").trim();
    if (q.length < MIN_Q || q.length > MAX_Q) {
      return errorJson(`'q' debe tener entre ${MIN_Q} y ${MAX_Q} caracteres.`, 400, SIN_CACHE);
    }

    const repo = repositorio();
    if (!repo) return errorJson("La información relacionada no está disponible.", 501, SIN_CACHE);

    const { texto, terminos } = prepararConsulta(q);
    if (terminos.length === 0) return Response.json({ coincidencia: null }, { headers: SIN_CACHE });

    try {
      const candidatos = await conPlazo(
        (async () => {
          if (!verificada) {
            if (!(await soloLectura())) return null;
            verificada = true;
          }
          return repo.buscar(texto, terminos);
        })(),
        timeoutMs,
      );
      if (candidatos === null) {
        log("[faq] conexión con permiso de escritura");
        return errorJson("La información relacionada no está disponible.", 503, SIN_CACHE);
      }
      return Response.json({ coincidencia: elegir(candidatos, umbral) }, { headers: SIN_CACHE });
    } catch (error) {
      log(`[faq] ${tipoDeError(error)}`);
      return errorJson("La información relacionada no está disponible.", 503, SIN_CACHE);
    }
  };
}
