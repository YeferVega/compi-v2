"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useLectorPagina } from "@/components/useVoz";
import { NIVELES_LETRA, aplicarPreferencias, leerPreferencias } from "@/components/preferencias";

/* El estado vive en los atributos de <html> (los pone el script del <head>). */
function suscribir(aviso: () => void) {
  const observador = new MutationObserver(aviso);
  observador.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema", "data-letra"] });
  return () => observador.disconnect();
}
const leerHtml = () => {
  const { tema = "claro", letra = "0" } = document.documentElement.dataset;
  return `${tema}|${letra}`;
};

function IconoLuna() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" strokeLinejoin="round" />
    </svg>
  );
}

function IconoParlante() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 9h4l5-4v14l-5-4H4z" strokeLinejoin="round" />
      <path d="M17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11" strokeLinecap="round" />
    </svg>
  );
}

/** Modo noche, tamaño de letra y lectura de la página en voz alta. */
export function BarraAccesibilidad() {
  const [tema, letraTexto] = useSyncExternalStore(suscribir, leerHtml, () => "claro|0").split("|");
  const oscuro = tema === "oscuro";
  const letra = Number(letraTexto) || 0;
  const lector = useLectorPagina();
  const [aviso, setAviso] = useState("");

  // Si la persona no eligió tema, se sigue el del teléfono cuando cambie.
  useEffect(() => {
    const consulta = window.matchMedia("(prefers-color-scheme: dark)");
    const alCambiar = () => {
      const p = leerPreferencias();
      if (p.tema === "sistema") aplicarPreferencias(p);
    };
    consulta.addEventListener("change", alCambiar);
    return () => consulta.removeEventListener("change", alCambiar);
  }, []);

  function cambiarLetra(paso: number) {
    const nueva = Math.min(Math.max(letra + paso, 0), NIVELES_LETRA - 1);
    aplicarPreferencias({ ...leerPreferencias(), letra: nueva });
    setAviso(`Letra tamaño ${nueva + 1} de ${NIVELES_LETRA}`);
  }

  return (
    <div role="group" aria-label="Opciones de lectura" className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        aria-pressed={oscuro}
        onClick={() => aplicarPreferencias({ ...leerPreferencias(), tema: oscuro ? "claro" : "oscuro" })}
        className="boton-chico aria-pressed:bg-sobre-banda aria-pressed:text-banda"
      >
        <IconoLuna />
        <span>
          <span className="sr-only">Modo </span>Noche
        </span>
      </button>

      <div role="group" aria-label="Tamaño de letra" className="flex gap-1">
        <button type="button" onClick={() => cambiarLetra(-1)} disabled={letra === 0} className="boton-chico px-3 text-sm">
          <span className="sr-only">Letra más pequeña, </span>A−
        </button>
        <button
          type="button"
          onClick={() => cambiarLetra(1)}
          disabled={letra === NIVELES_LETRA - 1}
          className="boton-chico px-3 text-lg"
        >
          <span className="sr-only">Letra más grande, </span>A+
        </button>
      </div>

      {lector.disponible && (
        <>
          {/* Un solo botón que cambia de nombre, para no perder el foco. */}
          <button
            type="button"
            onClick={
              lector.estado === "parado" ? lector.iniciar : lector.estado === "leyendo" ? lector.pausar : lector.continuar
            }
            className="boton-chico"
          >
            <IconoParlante />
            {lector.estado === "parado" ? (
              <span>
                Escuchar<span className="sr-only"> la página</span>
              </span>
            ) : lector.estado === "leyendo" ? (
              "Pausar"
            ) : (
              "Seguir"
            )}
          </button>
          {lector.estado !== "parado" && (
            <button type="button" onClick={lector.parar} className="boton-chico">
              Parar
            </button>
          )}
        </>
      )}

      <p role="status" className="sr-only">
        {aviso}
      </p>
    </div>
  );
}
