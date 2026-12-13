/**
 * Salida rápida, basada en el componente "Exit this page" de GOV.UK.
 * Al tocarla: 1) una capa lisa tapa la pantalla, 2) se calla la voz y el dictado y se borra
 * la memoria (lo registrado), 3) se reemplaza la página: "Atrás" no vuelve a Compi.
 */
export const SITIO_NEUTRO = "https://www.google.com/search?q=clima+hoy";

const VENTANA_SHIFT_MS = 5_000;
const PULSACIONES_SHIFT = 3;

type AlSalir = () => void;
const registrados = new Set<AlSalir>();

/** Registra algo que debe pasar al salir (callar la voz, borrar el relato). Devuelve cómo quitarlo. */
export function registrarAlSalir(accion: AlSalir): () => void {
  registrados.add(accion);
  return () => registrados.delete(accion);
}

export interface EntornoSalida {
  readonly cubrir: () => void;
  readonly reemplazar: (url: string) => void;
}

const navegador: EntornoSalida = {
  cubrir: () => {
    const capa = document.createElement("div");
    capa.setAttribute("aria-hidden", "true");
    capa.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:#ffffff";
    document.body.appendChild(capa);
  },
  reemplazar: (url) => window.location.replace(url),
};

export function salirRapido(entorno: EntornoSalida = navegador): void {
  entorno.cubrir();
  for (const accion of registrados) {
    try {
      accion();
    } catch {
      // Salir nunca se detiene por un fallo al callar o borrar.
    }
  }
  entorno.reemplazar(SITIO_NEUTRO);
}

/** Shift 3 veces en 5 segundos también sale (atajo del componente británico, para computador). */
export function crearDetectorShift() {
  let pulsaciones: readonly number[] = [];
  /** `repetida` = el teclado repite la tecla porque se mantiene presionada (escribir mayúsculas): no cuenta. */
  return (tecla: string, ahora: number, repetida = false): boolean => {
    if (tecla !== "Shift" || repetida) return false;
    pulsaciones = [...pulsaciones.filter((t) => ahora - t <= VENTANA_SHIFT_MS), ahora];
    if (pulsaciones.length < PULSACIONES_SHIFT) return false;
    pulsaciones = [];
    return true;
  };
}
