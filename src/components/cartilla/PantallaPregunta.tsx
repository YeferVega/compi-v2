"use client";

import { useId, type FormEvent, type ReactNode, type RefObject } from "react";
import { BotonGrabar } from "@/components/BotonGrabar";
import type { EstadoGrabacion } from "@/components/useGrabacion";
import { MAX_PREGUNTAS } from "@/domain/clasificacion";
import { claseBoton } from "./boton";
import { Pictograma, type NombrePictograma } from "./Pictograma";

interface PantallaPreguntaProps {
  readonly tituloRef: RefObject<HTMLHeadingElement | null>;
  readonly respuestaRef: RefObject<HTMLTextAreaElement | null>;
  readonly pregunta: string;
  /** Número de la pregunta que se muestra (1 o 2). */
  readonly numero: number;
  readonly pictograma: NombrePictograma;
  readonly respuesta: string;
  readonly cargando: boolean;
  readonly estadoVivo: ReactNode;
  readonly mensajeError: ReactNode;
  readonly onEscribir: (texto: string) => void;
  readonly onAgregar: (texto: string) => void;
  readonly onResponder: () => void;
  readonly onNoSe: () => void;
  readonly onEstadoVoz: (estado: EstadoGrabacion) => void;
}

/**
 * Una pregunta aclaratoria (máximo 2, R3). La única opción de un toque es "No sé", porque es la única
 * que el servidor entiende; lo demás se responde escribiendo o con voz. No se inventan opciones cerradas.
 */
export function PantallaPregunta({
  tituloRef,
  respuestaRef,
  pregunta,
  numero,
  pictograma,
  respuesta,
  cargando,
  estadoVivo,
  mensajeError,
  onEscribir,
  onAgregar,
  onResponder,
  onNoSe,
  onEstadoVoz,
}: PantallaPreguntaProps) {
  const ids = { titulo: useId(), campo: useId() };
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onResponder();
  };

  return (
    <form id="pregunta" onSubmit={enviar} aria-labelledby={ids.titulo} noValidate>
      <Pictograma nombre={pictograma} tamano={48} className="mb-3 text-cobalto" />
      <h1 id={ids.titulo} ref={tituloRef} tabIndex={-1} className="text-titulo leading-tight font-extrabold">
        {pregunta}
      </h1>
      <p className="mt-2 text-suave">
        Pregunta {numero} de máximo {MAX_PREGUNTAS}.
      </p>

      <button
        type="button"
        disabled={cargando}
        onClick={onNoSe}
        className={claseBoton({ variante: "opcion", tamano: "opcion", extra: "mt-6" })}
      >
        <Pictograma nombre="nose" />
        No sé
      </button>

      <label htmlFor={ids.campo} className="mt-6 mb-2 block font-bold">
        Su respuesta
      </label>
      <BotonGrabar onTexto={onAgregar} campoRef={respuestaRef} onEstado={onEstadoVoz} puedeEnviar={respuesta.trim().length > 0}>
        <textarea
          id={ids.campo}
          ref={respuestaRef}
          value={respuesta}
          maxLength={500}
          onChange={(e) => onEscribir(e.target.value)}
          rows={3}
          autoComplete="off"
          className="campo-renglones w-full resize-none rounded-md border-2 border-input bg-background px-3.5 pr-20 [field-sizing:content]"
        />
      </BotonGrabar>
      {estadoVivo}
      {mensajeError}
    </form>
  );
}

export function PiePregunta({ deshabilitado }: { readonly deshabilitado: boolean }) {
  return (
    <button type="submit" form="pregunta" disabled={deshabilitado} className={claseBoton()}>
      Responder
      <Pictograma nombre="derecha" tamano={24} />
    </button>
  );
}
