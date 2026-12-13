"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { crearAvisoVoz } from "@/components/aviso-voz";
import { AVISO_VOZ, MICROFONO_BLOQUEADO } from "@/components/contenido-fijo";
import { claseBoton } from "@/components/cartilla/boton";
import { Pictograma } from "@/components/cartilla/Pictograma";
import { MensajeError } from "@/components/Controles";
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
  children,
}: {
  onTexto: (texto: string) => void;
  /** Campo de texto al que pasa el foco si la persona prefiere escribir o se alcanza el límite. */
  campoRef: RefObject<HTMLTextAreaElement | null>;
  onEstado?: (estado: EstadoGrabacion) => void;
  /** El campo de texto: con él, el botón queda en su esquina; sin él, ocupa todo el ancho. */
  children?: ReactNode;
}) {
  const alTeclado = useCallback(() => campoRef.current?.focus(), [campoRef]);
  const grabacion = useGrabacion(onTexto, alTeclado);
  const aviso = useRef(crearAvisoVoz(() => window.localStorage));
  const [mostrarAviso, setMostrarAviso] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);
  const ventana = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mostrarAviso) return;
    titulo.current?.focus();
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMostrarAviso(false);
        campoRef.current?.focus();
        return;
      }
      if (e.key !== "Tab" || !ventana.current) return;
      // El foco da la vuelta dentro del aviso: no se escapa a la página de atrás.
      const botones = [...ventana.current.querySelectorAll<HTMLElement>("button")];
      const primero = botones[0];
      const ultimo = botones[botones.length - 1];
      if (!primero || !ultimo) return;
      const dentro = ventana.current.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === primero || !dentro)) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && (document.activeElement === ultimo || !dentro)) {
        e.preventDefault();
        primero.focus();
      }
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [mostrarAviso, campoRef]);

  useEffect(() => onEstado?.(grabacion.estado), [grabacion.estado, onEstado]);

  if (!grabacion.disponible) {
    return (
      <div className="flex flex-col gap-3">
        {children}
        <p className="text-suave">Para hablar, use el micrófono del teclado.</p>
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

  const boton = (
    <button
      type="button"
      onClick={alTocar}
      aria-pressed={grabando}
      disabled={grabacion.estado === "transcribiendo"}
      className={claseBoton({
        variante: grabando ? "principal" : "contorno",
        tamano: "franja",
        ancho: children ? "auto" : "completo",
        hueco: 2,
      })}
    >
      <Pictograma nombre="microfono" tamano={24} />
      {grabando ? "Grabando… toque para terminar" : "Hablar"}
    </button>
  );

  return (
    <div className="flex flex-col gap-3">
      {children ? (
        <div className="relative">
          {children}
          <div className="absolute right-2 bottom-2">{boton}</div>
        </div>
      ) : (
        boton
      )}
      <p className="text-suave">{AVISO_VOZ.linea}</p>

      {mostrarAviso && (
        // Ventana encima de todo: en un teléfono el aviso no puede quedar fuera de la pantalla.
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 sm:items-center">
          <div
            ref={ventana}
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-aviso-voz"
            className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-md border-2 border-primary bg-background shadow-xl"
          >
            <div className="flex items-center gap-3 bg-primary px-4 py-3 text-primary-foreground">
              <Pictograma nombre="microfono" tamano={32} />
              <h3 id="titulo-aviso-voz" ref={titulo} tabIndex={-1} className="text-lg font-extrabold">
                {AVISO_VOZ.titulo}
              </h3>
            </div>
            <div className="flex flex-col gap-4 p-4">
              <p>{AVISO_VOZ.texto}</p>
              <p className="rounded-md border-2 border-primary p-3 font-bold">{AVISO_VOZ.permitir}</p>
              <button type="button" onClick={aceptar} className={claseBoton()}>
                {AVISO_VOZ.aceptar}
              </button>
              <button type="button" onClick={preferirEscribir} className={claseBoton({ variante: "contorno", tamano: "secundario" })}>
                {AVISO_VOZ.rechazar}
              </button>
            </div>
          </div>
        </div>
      )}

      {grabacion.bloqueado && (
        <section role="alert" className="flex flex-col gap-3 rounded-md border-2 border-destructive p-4">
          <p className="flex items-center gap-2 font-extrabold text-destructive">
            <Pictograma nombre="microfono" tamano={24} />
            {MICROFONO_BLOQUEADO.titulo}
          </p>
          <p>{MICROFONO_BLOQUEADO.intro}</p>
          <ol className="flex list-decimal flex-col gap-1 pl-6">
            {MICROFONO_BLOQUEADO.pasos.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
          <button type="button" onClick={preferirEscribir} className={claseBoton({ variante: "contorno", tamano: "secundario" })}>
            {AVISO_VOZ.rechazar}
          </button>
        </section>
      )}

      {grabacion.error && <MensajeError>{grabacion.error}</MensajeError>}
    </div>
  );
}
