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
  variante = "esquina",
  onEscribir,
  children,
}: {
  onTexto: (texto: string) => void;
  /** Campo de texto al que pasa el foco si la persona prefiere escribir o se alcanza el límite. */
  campoRef: RefObject<HTMLTextAreaElement | null>;
  onEstado?: (estado: EstadoGrabacion) => void;
  /** "grande": el micrófono primero, solo en la pantalla; "esquina": "Hablar" dentro de la caja de texto. */
  variante?: "grande" | "esquina";
  /** La persona prefiere escribir (variante grande): se pasa a la caja de texto. */
  onEscribir?: () => void;
  /** La caja de texto: el botón "Hablar" queda en su esquina. */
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
  const onEscribirRef = useRef(onEscribir);
  useEffect(() => {
    onEscribirRef.current = onEscribir;
  });
  const ventana = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mostrarAviso) return;
    titulo.current?.focus();
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMostrarAviso(false);
        if (onEscribirRef.current) onEscribirRef.current();
        else campoRef.current?.focus();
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



  const grabando = grabacion.estado === "grabando";
  const transcribiendo = grabacion.estado === "transcribiendo";

  const botonEscribir = (
    <button type="button" onClick={() => preferirEscribir()} className={claseBoton({ variante: "contorno", tamano: "secundario", hueco: 2 })}>
      <Pictograma nombre="lapiz" tamano={24} />
      {AVISO_VOZ.rechazar}
    </button>
  );

  if (!grabacion.disponible) {
    if (variante === "grande") {
      return (
        <div className="flex flex-col gap-3">
          <p className="text-suave">Para hablar, use el micrófono del teclado.</p>
          {botonEscribir}
          {grabacion.error && <MensajeError>{grabacion.error}</MensajeError>}
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-3">
        {children}
        <p className="text-suave">Para hablar, use el micrófono del teclado.</p>
        {grabacion.error && <MensajeError>{grabacion.error}</MensajeError>}
      </div>
    );
  }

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
    if (grabando || transcribiendo) grabacion.cancelar();
    if (onEscribir) onEscribir();
    else campoRef.current?.focus();
  }

  const nombre = grabando ? "Grabando… toque para terminar" : transcribiendo ? "Pasando su voz a texto…" : "Hablar";

  return (
    <div className="flex flex-col gap-3">
      {variante === "grande" ? (
        <div className="flex flex-col items-center gap-1 text-center">
          <button
            type="button"
            onClick={alTocar}
            aria-pressed={grabando}
            disabled={transcribiendo}
            className={`grid size-36 place-items-center rounded-full border-8 border-primary transition-colors duration-150 hover:bg-primary hover:text-primary-foreground focus-visible:outline-offset-4 disabled:opacity-70 ${
              grabando ? "bg-primary text-primary-foreground motion-safe:animate-pulse" : "bg-primary/25 text-foreground"
            }`}
          >
            <Pictograma nombre="microfono" tamano={56} />
            <span className="sr-only">{nombre}</span>
          </button>
          <p aria-hidden="true" className="mt-3 font-bold">
            {grabando ? "Grabando… toque el micrófono para terminar" : transcribiendo ? "Pasando su voz a texto…" : "Toque y cuénteme"}
          </p>
          <p className="text-suave">Sin nombres ni cédulas.</p>
          <div className="mt-4 w-full">{botonEscribir}</div>
        </div>
      ) : (
        <>
          <div className="relative">
            {children}
            <div className="absolute right-2 bottom-2">
              <button
                type="button"
                onClick={alTocar}
                aria-pressed={grabando}
                disabled={transcribiendo}
                className={claseBoton({
                  variante: grabando ? "principal" : "contorno",
                  tamano: "franja",
                  ancho: "auto",
                  hueco: 2,
                  extra: "hover:bg-primary hover:text-primary-foreground",
                })}
              >
                <Pictograma nombre="microfono" tamano={24} />
                {nombre}
              </button>
            </div>
          </div>
          <p className="text-suave">{AVISO_VOZ.linea}</p>
        </>
      )}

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
