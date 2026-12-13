import "server-only";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { clasificadorSinIA } from "@/domain/clasificador-sin-ia";
import type { Clasificador } from "@/domain/clasificacion";
import {
  crearLimitador,
  crearPresupuestoDiario,
  leerPresupuesto,
  type Limitador,
  type PresupuestoDiario,
} from "@/domain/limite";
import { MATRIZ } from "@/domain/matriz";
import type { Matriz } from "@/domain/rutas";
import type { Dependencias } from "@/domain/orientar";
import {
  clasificadorConRespaldo,
  crearClasificadorClaude,
  esquemaClasificacionIA,
  type LlamarModelo,
} from "@/server/clasificador-claude";
import { BETAS, MODELO, clienteIA, iaDisponible } from "@/server/ia";

/** Llamada real a Claude con salida estructurada validada por Zod. */
export function crearLlamarClaude(matriz: Matriz): LlamarModelo {
  const formato = betaZodOutputFormat(esquemaClasificacionIA(matriz));
  return async (sistema, mensaje) => {
    const respuesta = await clienteIA().beta.messages.parse({
      model: MODELO,
      // La salida es un JSON corto; un tope bajo limita el costo por petición (abuso).
      max_tokens: 1000,
      betas: BETAS,
      fallbacks: "default",
      output_config: { effort: "low", format: formato },
      system: [{ type: "text", text: sistema, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: mensaje }],
    });
    return { stop_reason: respuesta.stop_reason, parsed_output: respuesta.parsed_output };
  };
}

export interface ControlIA {
  readonly limitador: Limitador;
  readonly presupuesto: PresupuestoDiario;
  readonly log: (mensaje: string) => void;
}

/**
 * Antes de cada llamada a Claude revisa el límite por IP y el presupuesto diario. Si alguno se agota,
 * clasifica por palabras clave (modo `respaldo`, la urgencia se sigue detectando) sin llamar al modelo.
 * El límite por IP se revisa primero para que una IP abusiva no gaste el presupuesto de todos.
 * El log lleva solo el tipo (`limite_ip`, `presupuesto`): nunca la IP ni el relato (R6).
 */
export function clasificadorConControl(
  principal: Clasificador,
  matriz: Matriz,
  ip: string,
  { limitador, presupuesto, log }: ControlIA,
): Clasificador {
  const respaldo = clasificadorSinIA(matriz, "respaldo");
  return {
    clasificar(texto, respuestas) {
      if (!limitador.intentar(ip).permitido) {
        log("[limite] limite_ip");
        return respaldo.clasificar(texto, respuestas);
      }
      if (!presupuesto.consumir()) {
        log("[limite] presupuesto");
        return respaldo.clasificar(texto, respuestas);
      }
      return principal.clasificar(texto, respuestas);
    },
  };
}

/** 15 llamadas de IA por minuto y por IP; instancia única por proceso (no es un límite global). */
const limitadorIA = crearLimitador({ max: 15, ventanaMs: 60_000, maxClaves: 10_000 }, () => Date.now());
let presupuestoIA: PresupuestoDiario | null = null;

function controlProduccion(): ControlIA {
  presupuestoIA ??= crearPresupuestoDiario(leerPresupuesto(process.env.PRESUPUESTO_DIARIO_IA), () => Date.now());
  return { limitador: limitadorIA, presupuesto: presupuestoIA, log: console.error };
}

/** Clasificador de producción: Claude con respaldo y control de gasto, o palabras clave si no hay IA. */
export function clasificadorProduccion(matriz: Matriz = MATRIZ, ip = "desconocida"): Clasificador {
  if (!iaDisponible()) return clasificadorSinIA(matriz);
  const claude = clasificadorConRespaldo(
    crearClasificadorClaude(matriz, crearLlamarClaude(matriz)),
    matriz,
    console.error,
  );
  return clasificadorConControl(claude, matriz, ip, controlProduccion());
}

export function dependenciasOrientar(ip = "desconocida"): Dependencias {
  return { clasificador: clasificadorProduccion(MATRIZ, ip), matriz: MATRIZ, reloj: () => performance.now() };
}
