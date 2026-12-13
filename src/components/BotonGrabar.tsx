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
  /** La caja de texto: se oculta mientras se dicta y vuelve con el texto al terminar. */
  children?: ReactNode;
}) {
  const alTeclado = useCallback(() => campoRef.current?.focus(), [campoRef]);
  // Apenas llega el texto dictado, el cursor va al campo para que la persona lo lea y lo corrija.
  const alTexto = useCallback(
    (texto: string) => {
      onTexto(texto);
      campoRef.current?.focus();
    },
    [onTexto, campoRef],
  );
  const grabacion = useGrabacion(alTexto, alTeclado);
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

  // Al terminar de dictar vuelve la caja de texto: el cursor va ahí para leer y corregir.
  const estadoAnterior = useRef(grabacion.estado);
  useEffect(() => {
    if (estadoAnterior.current !== "listo" && grabacion.estado === "listo") campoRef.current?.focus();
    estadoAnterior.current = grabacion.estado;
  }, [grabacion.estado, campoRef]);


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

  const transcribiendo = grabacion.estado === "transcribiendo";
  /** Dictando: se ve solo el botón grande; si no, solo la caja de texto. */
  const dictando = grabando || transcribiendo;

  function alTocar() {
    if (grabando) return grabacion.detener();
    if (grabacion.estado !== "listo") return;
    if (aviso.current.haAceptado()) return void grabacion.iniciar();
    setMostrarAviso(true);
  }

  function aceptar() {
    aviso.current.aceptar();
    setMostrarAviso(false);
    void grabacion.iniciar(); // en el mismo toque (iOS lo exige)
  }

  function preferirEscribir() {
    setMostrarAviso(false);
    if (dictando) grabacion.cancelar();
    campoRef.current?.focus();
  }

  return (
    <div className="flex flex-col gap-3">
      <div hidden={dictando}>{children}</div>

      {dictando ? (
        <div className="flex flex-col items-center gap-3 py-2">
          <button
            type="button"
            onClick={alTocar}
            aria-pressed={grabando}
            disabled={transcribiendo}
            className={`grid size-24 place-items-center rounded-full border-4 border-primary transition-colors duration-150 hover:bg-primary hover:text-primary-foreground focus-visible:outline-offset-4 disabled:opacity-70 ${
              grabando ? "bg-primary text-primary-foreground motion-safe:animate-pulse" : "bg-background text-primary"
            }`}
          >
            <Pictograma nombre="microfono" tamano={48} />
            <span className="sr-only">{grabando ? "Grabando… toque para terminar" : "Pasando su voz a texto…"}</span>
          </button>
          <p aria-hidden="true" className="text-center font-bold">
            {grabando ? "Grabando… toque el micrófono para terminar" : "Pasando su voz a texto…"}
          </p>
          {grabando && (
            <button type="button" onClick={preferirEscribir} className={claseBoton({ variante: "enlace" })}>
              {AVISO_VOZ.rechazar}
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={alTocar}
          className={claseBoton({ variante: "contorno", tamano: "secundario", hueco: 2, extra: "group" })}
        >
          <span className="grid size-10 place-items-center rounded-full border-2 border-primary text-primary transition-colors duration-150 group-hover:bg-primary group-hover:text-primary-foreground">
            <Pictograma nombre="microfono" tamano={24} />
          </span>
          Hablar en vez de escribir
        </button>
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
