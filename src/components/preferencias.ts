/**
 * Preferencias de lectura: tema (día, noche o el del teléfono) y tamaño de letra.
 * Se guardan solo en el teléfono (localStorage) y se aplican como atributos de
 * <html>: data-tema="claro|oscuro" y data-letra="0..3".
 */

export type Tema = "sistema" | "claro" | "oscuro";
export interface Preferencias {
  tema: Tema;
  letra: number;
}

export const CLAVE = "compi-preferencias";
export const NIVELES_LETRA = 4;
export const PREFERENCIAS_INICIALES: Preferencias = { tema: "sistema", letra: 0 };

/**
 * Se ejecuta en <head> antes de pintar la página, para que no se vea un
 * destello blanco en modo noche ni un salto de tamaño de letra.
 */
export const SCRIPT_PREFERENCIAS = `(function(){try{
var p=JSON.parse(localStorage.getItem(${JSON.stringify(CLAVE)})||"{}");
var t=p.tema==="claro"||p.tema==="oscuro"?p.tema:(matchMedia("(prefers-color-scheme: dark)").matches?"oscuro":"claro");
var l=Math.min(Math.max(parseInt(p.letra,10)||0,0),${NIVELES_LETRA - 1});
var h=document.documentElement;h.dataset.tema=t;h.dataset.letra=String(l);
}catch(e){}})();`;

export function leerPreferencias(): Preferencias {
  try {
    const p = JSON.parse(localStorage.getItem(CLAVE) ?? "{}") as Partial<Preferencias>;
    return {
      tema: p.tema === "claro" || p.tema === "oscuro" ? p.tema : "sistema",
      letra: Math.min(Math.max(Number(p.letra) || 0, 0), NIVELES_LETRA - 1),
    };
  } catch {
    return PREFERENCIAS_INICIALES;
  }
}

export function temaEfectivo(tema: Tema): "claro" | "oscuro" {
  if (tema !== "sistema") return tema;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "oscuro" : "claro";
}

export function aplicarPreferencias(p: Preferencias) {
  const h = document.documentElement;
  h.dataset.tema = temaEfectivo(p.tema);
  h.dataset.letra = String(p.letra);
  try {
    localStorage.setItem(CLAVE, JSON.stringify(p));
  } catch {
    // Navegación privada sin almacenamiento: se aplica igual, solo no se recuerda.
  }
}
