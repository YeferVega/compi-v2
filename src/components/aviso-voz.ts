/**
 * Consentimiento para enviar la voz a terceros (Ley 1581 de 2012). Solo se guarda la versión
 * del aviso en el teléfono: sin fecha ni identificadores. Falla cerrado: si no se puede leer
 * o la versión es otra, el aviso se muestra de nuevo.
 */

/** Hay que subirla cuando cambie el texto del aviso (AVISO_VOZ en contenido-fijo.ts). */
export const AVISO_VOZ_VERSION = 1;
export const CLAVE_AVISO = "compi-aviso-voz";

export interface AlmacenAviso {
  getItem(clave: string): string | null;
  setItem(clave: string, valor: string): void;
}

export interface AvisoVoz {
  haAceptado(): boolean;
  aceptar(): void;
}

/** `almacen` se inyecta (puede lanzar si no hay localStorage). Sin almacenamiento, se recuerda en memoria. */
export function crearAvisoVoz(almacen: () => AlmacenAviso): AvisoVoz {
  let enMemoria = false;
  return {
    haAceptado() {
      if (enMemoria) return true;
      try {
        return almacen().getItem(CLAVE_AVISO) === String(AVISO_VOZ_VERSION);
      } catch {
        return false;
      }
    },
    aceptar() {
      enMemoria = true;
      try {
        almacen().setItem(CLAVE_AVISO, String(AVISO_VOZ_VERSION));
      } catch {
        // Navegación privada: queda solo en memoria durante la visita.
      }
    },
  };
}
