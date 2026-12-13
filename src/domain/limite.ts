/** Reloj inyectado en milisegundos (época Unix): el dominio nunca lee la hora por sí mismo. */
export type Reloj = () => number;

export interface PoliticaLimite {
  /** Llamadas permitidas por clave en cada ventana. */
  readonly max: number;
  readonly ventanaMs: number;
  /** Tope de claves en memoria: al pasarlo se descarta la más vieja. */
  readonly maxClaves: number;
}

export type ResultadoLimite =
  | { readonly permitido: true }
  | { readonly permitido: false; readonly reintentarEnMs: number };

export interface Limitador {
  intentar(clave: string): ResultadoLimite;
  /** Claves guardadas ahora (para comprobar que el mapa está acotado). */
  tamano(): number;
}

interface Ventana {
  readonly inicio: number;
  cuenta: number;
}

/** Ventana fija por clave con un mapa acotado. Una instancia = un proceso; no es un límite global. */
export function crearLimitador(politica: PoliticaLimite, reloj: Reloj): Limitador {
  const ventanas = new Map<string, Ventana>();

  function liberarEspacio(ahora: number): void {
    for (const [clave, v] of ventanas) {
      if (ahora - v.inicio >= politica.ventanaMs) ventanas.delete(clave);
    }
    // Map conserva el orden de inserción: la primera clave es la de ventana más vieja.
    while (ventanas.size >= politica.maxClaves) {
      const masVieja = ventanas.keys().next();
      if (masVieja.done) break;
      ventanas.delete(masVieja.value);
    }
  }

  return {
    intentar(clave) {
      const ahora = reloj();
      const actual = ventanas.get(clave);
      if (actual && ahora - actual.inicio < politica.ventanaMs) {
        if (actual.cuenta >= politica.max) {
          return { permitido: false, reintentarEnMs: actual.inicio + politica.ventanaMs - ahora };
        }
        actual.cuenta += 1;
        return { permitido: true };
      }
      ventanas.delete(clave);
      if (ventanas.size >= politica.maxClaves) liberarEspacio(ahora);
      ventanas.set(clave, { inicio: ahora, cuenta: 1 });
      return { permitido: true };
    },
    tamano: () => ventanas.size,
  };
}

const BOGOTA_UTC_MENOS_MS = 5 * 60 * 60 * 1000;

/** Día calendario (AAAA-MM-DD) en Bogotá, que no usa horario de verano (UTC-5). */
export function diaBogota(fecha: Date): string {
  return new Date(fecha.getTime() - BOGOTA_UTC_MENOS_MS).toISOString().slice(0, 10);
}

export interface PresupuestoDiario {
  /** true si aún hay cupo hoy (y lo gasta). */
  consumir(): boolean;
}

/** Cupo de llamadas de IA por día de Bogotá; se reinicia a las 00:00 locales. */
export function crearPresupuestoDiario(max: number, reloj: Reloj): PresupuestoDiario {
  let dia = diaBogota(new Date(reloj()));
  let usadas = 0;
  return {
    consumir() {
      const hoy = diaBogota(new Date(reloj()));
      if (hoy !== dia) {
        dia = hoy;
        usadas = 0;
      }
      if (usadas >= max) return false;
      usadas += 1;
      return true;
    },
  };
}

export const PRESUPUESTO_DIARIO_POR_DEFECTO = 2000;

/** Valor de `PRESUPUESTO_DIARIO_IA`: entero positivo, o el valor por defecto si falta o no es válido. */
export function leerPresupuesto(valor: string | undefined, porDefecto = PRESUPUESTO_DIARIO_POR_DEFECTO): number {
  const n = Number(valor);
  return valor !== undefined && Number.isInteger(n) && n > 0 ? n : porDefecto;
}
