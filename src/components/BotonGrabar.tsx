"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { crearAvisoVoz } from "@/components/aviso-voz";
import { AVISO_VOZ } from "@/components/contenido-fijo";
import { IconoMicrofono, MensajeError } from "@/components/Controles";
import { useGrabacion, type EstadoGrabacion } from "@/components/useGrabacion";

/**
 * Botón de voz con el aviso de la Ley 1581: antes de la primera grabación se muestra el
 * aviso y no se toca el micrófono ni el dictado hasta que la persona acepta. Al aceptar,
 * la grabación empieza en el mismo toque (iOS lo exige).
 */
export function BotonGrabar({
  onTexto,
  campoRef,
  onEstado,
}: {
  onTexto: (texto: string) => void;
  /** Campo de texto al que pasa el foco si la persona prefiere escribir o se alcanza el límite. */
  campoRef: RefObject<HTMLTextAreaElement | null>;
  onEstado?: (estado: EstadoGrabacion) => void;
}) {
  const alTeclado = useCallback(() => campoRef.current?.focus(), [campoRef]);
  const grabacion = useGrabacion(onTexto, alTeclado);
  const aviso = useRef(crearAvisoVoz(() => window.localStorage));
  const [mostrarAviso, setMostrarAviso] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (mostrarAviso) titulo.current?.focus();
  }, [mostrarAviso]);

  useEffect(() => onEstado?.(grabacion.estado), [grabacion.estado, onEstado]);

  if (!grabacion.disponible) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-base text-sobre-banda-suave">Para hablar, use el micrófono del teclado.</p>
        {grabacion.error && <MensajeError>{grabacion.error}</MensajeError>}
      </div>
    );
  }

  const grabando = grabacion.estado === "grabando";

  function alTocar() {
    if (grabando) return grabacion.detener();
    if (grabacion.estado !== "listo") return;
    if (aviso.current.haAceptado()) return void grabacion.iniciar();
    setMostrarAviso(true);
  }

  function aceptar() {
    aviso.current.aceptar();
    setMostrarAviso(false);
    void grabacion.iniciar(); // en el mismo toque
  }

  function preferirEscribir() {
    setMostrarAviso(false);
    campoRef.current?.focus();
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={alTocar}
        aria-pressed={grabando}
        disabled={grabacion.estado === "transcribiendo"}
        className="boton-claro"
      >
        <IconoMicrofono />
        {grabando ? "Grabando… toque para terminar" : "Hablar"}
      </button>
      <p className="text-base text-sobre-banda-suave">{AVISO_VOZ.linea}</p>

      {mostrarAviso && (
        <section aria-labelledby="titulo-aviso-voz" className="tarjeta flex flex-col gap-4 text-texto">
          <h3 id="titulo-aviso-voz" ref={titulo} tabIndex={-1} className="tarjeta-titulo">
            {AVISO_VOZ.titulo}
          </h3>
          <p>{AVISO_VOZ.texto}</p>
          <button type="button" onClick={aceptar} className="boton-principal">
            {AVISO_VOZ.aceptar}
          </button>
          <button type="button" onClick={preferirEscribir} className="boton-contorno text-enlace">
            {AVISO_VOZ.rechazar}
          </button>
        </section>
      )}

      {grabacion.error && <MensajeError>{grabacion.error}</MensajeError>}
    </div>
  );
}
