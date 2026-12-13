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
  /** Interruptor "Hablar en vez de escribir": apagado se escribe; encendido aparece el micrófono. */
  const [activo, setActivo] = useState(false);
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

  const transcribiendo = grabacion.estado === "transcribiendo";
  // Micrófono bloqueado: el interruptor vuelve a "escribir" y se muestran los pasos para permitirlo.
  const encendido = activo && !grabacion.bloqueado;

  /** Encender: aviso (la primera vez) y luego grabar en el mismo toque. Apagar: volver a escribir. */
  function alternar() {
    if (encendido) {
      if (grabando) grabacion.detener();
      setActivo(false);
      campoRef.current?.focus();
      return;
    }
    if (!aviso.current.haAceptado()) return setMostrarAviso(true);
    setActivo(true);
    if (grabacion.estado === "listo") void grabacion.iniciar();
  }

  function alTocarMicrofono() {
    if (grabando) return grabacion.detener();
    if (grabacion.estado === "listo") void grabacion.iniciar();
  }

  function aceptar() {
    aviso.current.aceptar();
    setMostrarAviso(false);
    setActivo(true);
    void grabacion.iniciar(); // en el mismo toque (iOS lo exige)
  }

  function preferirEscribir() {
    setMostrarAviso(false);
    setActivo(false);
    campoRef.current?.focus();
  }

  const textoMicrofono = grabando
    ? "Grabando… toque para terminar"
    : transcribiendo
      ? "Pasando su voz a texto…"
      : "Toque para hablar";

  return (
    <div className="flex flex-col gap-3">
      {children}

      <button
        type="button"
        role="switch"
        aria-checked={encendido}
        onClick={alternar}
        disabled={transcribiendo}
        className="flex min-h-12 w-fit items-center gap-3 rounded-md py-1 pr-2 font-bold disabled:opacity-70"
      >
        <span
          aria-hidden="true"
          className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border-2 transition-colors duration-150 ${
            encendido ? "border-primary bg-primary" : "border-input bg-background"
          }`}
        >
          <span
            className={`absolute size-6 rounded-full transition-transform duration-150 ${
              encendido ? "translate-x-6 bg-primary-foreground" : "translate-x-0.5 bg-tinta"
            }`}
          />
        </span>
        <Pictograma nombre="microfono" tamano={24} />
        Hablar en vez de escribir
      </button>

      {encendido && (
        <div className="flex flex-col items-center gap-2 py-2">
          <button
            type="button"
            onClick={alTocarMicrofono}
            aria-pressed={grabando}
            aria-label={textoMicrofono}
            disabled={transcribiendo}
            className={`grid size-24 place-items-center rounded-full border-4 border-primary transition-colors duration-150 hover:bg-primary hover:text-primary-foreground focus-visible:outline-offset-4 disabled:opacity-70 ${
              grabando ? "bg-primary text-primary-foreground motion-safe:animate-pulse" : "bg-background text-primary"
            }`}
          >
            <Pictograma nombre="microfono" tamano={48} />
          </button>
          <p aria-hidden="true" className="text-center font-bold">
            {textoMicrofono}
          </p>
        </div>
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
