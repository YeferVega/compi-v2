"use client";

import { useEffect, useRef, useState } from "react";
import { Ajustes, INICIALES } from "./Ajustes";
import { variablesDeLectura } from "./lectura";
import { Pictograma } from "./Pictograma";

interface MarcoProps {
  readonly children: React.ReactNode;
  /** La acción principal vive siempre en el mismo sitio: el pie fijo. */
  readonly pie?: React.ReactNode;
  /** La ruta urgente no tiene pie: su acción es llamar, y nada debe tapar las líneas de ayuda. */
  readonly sinPie?: boolean;
  /** Botón a la derecha de la franja (salida rápida). Va primero en el DOM para el lector de pantalla. */
  readonly franjaDerecha?: React.ReactNode;
  /** Oculta el nombre del producto (ruta urgente: por si otra persona mira la pantalla). */
  readonly discreto?: boolean;
}

/** En monitores grandes la columna crece un poco, sin pasar de una línea cómoda de leer. */
const COLUMNA = "mx-auto w-full max-w-xl px-5 lg:max-w-2xl";
/** Si la franja y el pie juntos ocupan más que esto de la pantalla, dejan de estar fijos. */
const FRACCION_MAXIMA_FIJOS = 0.45;
/** Clave de la versión anterior, que guardaba las preferencias en el teléfono. Se borra al cargar. */
const CLAVE_ANTIGUA = "compi-preferencias";

/**
 * Con letra muy grande (teléfono al máximo + A+) en un celular pequeño, la franja y el pie fijos
 * taparían el contenido. Se miden y, si no caben, se desplazan con la página.
 * Sin `ResizeObserver` quedan fijos con `sticky`.
 */
function useFijosCaben(franja: React.RefObject<HTMLElement | null>, pie: React.RefObject<HTMLElement | null>) {
  const [caben, setCaben] = useState(true);
  useEffect(() => {
    const medir = () => {
      const alto = (franja.current?.offsetHeight ?? 0) + (pie.current?.offsetHeight ?? 0);
      setCaben(alto <= window.innerHeight * FRACCION_MAXIMA_FIJOS);
    };
    medir();
    const observador = typeof ResizeObserver === "function" ? new ResizeObserver(medir) : null;
    if (franja.current) observador?.observe(franja.current);
    if (pie.current) observador?.observe(pie.current);
    window.addEventListener("resize", medir);
    return () => {
      observador?.disconnect();
      window.removeEventListener("resize", medir);
    };
  }, [franja, pie]);
  return caben;
}

/** Marco fijo: la franja arriba y la acción abajo nunca se mueven; solo cambia el contenido. */
export function Marco({ children, pie, sinPie = false, franjaDerecha, discreto = false }: MarcoProps) {
  const [lectura, cambiar] = useState(INICIALES);
  const franja = useRef<HTMLElement>(null);
  const piePagina = useRef<HTMLElement>(null);
  const fijos = useFijosCaben(franja, piePagina) ? "sticky" : "static";

  // Las preferencias ya no se guardan: se borra lo que dejó la versión anterior.
  useEffect(() => {
    try {
      window.localStorage.removeItem(CLAVE_ANTIGUA);
    } catch {
      // Sin almacenamiento no hay nada que borrar.
    }
  }, []);

  return (
    <div
      className="compi flex min-h-dvh flex-col bg-papel text-tinta"
      data-tema={lectura.tema}
      data-contraste={lectura.contraste}
      style={variablesDeLectura(lectura) as React.CSSProperties}
    >
      <header ref={franja} className={`${fijos} top-0 z-10 bg-[#1f4fd1] text-white`}>
        <div className={`${COLUMNA} flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-2 py-1`}>
          {franjaDerecha && <div className="order-last">{franjaDerecha}</div>}
          <p className="flex items-center gap-2.5 font-extrabold">
            <Pictograma nombre="puerta" tamano={26} />
            <span className={discreto ? "sr-only" : undefined}>compi</span>
          </p>
        </div>
      </header>
      <main id="contenido" className={`${COLUMNA} flex-1 pt-5 pb-8`}>
        {children}
      </main>
      {!sinPie && (
        <footer ref={piePagina} className={`${fijos} bottom-0 border-t-2 border-tinta bg-papel`}>
          <div className={`${COLUMNA} acciones pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]`}>
            {pie}
            <Ajustes lectura={lectura} cambiar={cambiar} />
          </div>
        </footer>
      )}
    </div>
  );
}
