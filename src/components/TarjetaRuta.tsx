"use client";

import { useEffect, useRef, type ReactNode } from "react";
import {
  AVISO_DERIVACION,
  AVISO_ORIENTACION,
  BANDA_URGENCIA,
  HABLA_CON_PERSONA,
} from "@/components/contenido-fijo";
import { ListaChevron } from "@/components/Controles";
import { useLeerRuta } from "@/components/useVoz";
import type { RespuestaPublica } from "@/domain/respuesta-publica";

type RespuestaRuta = Extract<RespuestaPublica, { tipo: "ruta" }>;

/**
 * Tarjeta de la ruta (R1: solo datos de la ruta; el `resumen` del modelo no se muestra).
 * Orden fijo (constitución §3): banda de urgencia, Vaya a, Qué llevar y qué hacer,
 * Antes de demandar, Por qué y normas, Habla con una persona.
 */
export function TarjetaRuta({
  respuesta,
  onReiniciar,
  relacionadas,
}: {
  respuesta: RespuestaRuta;
  onReiniciar: () => void;
  /** Hueco para las preguntas frecuentes (Fase 4); el padre no lo pasa si es urgente o derivado. */
  relacionadas?: ReactNode;
}) {
  const { ruta, derivado, urgente } = respuesta;
  const lectura = useLeerRuta(ruta);
  const titulo = useRef<HTMLHeadingElement>(null);

  // Al aparecer la tarjeta, el foco va al título (la banda si es urgente).
  useEffect(() => titulo.current?.focus(), []);

  return (
    <article className="flex flex-1 flex-col">
      {urgente && (
        <section role="alert" className="banda-alerta">
          <div className="contenedor flex flex-col gap-2 py-6">
            <h2 ref={titulo} tabIndex={-1} className="text-2xl leading-tight font-black">
              {BANDA_URGENCIA.titulo}
            </h2>
            <p>{BANDA_URGENCIA.detalle}</p>
          </div>
        </section>
      )}

      <section className="banda-azul">
        <div className="contenedor flex flex-col gap-4 pt-10 pb-12">
          <h2 ref={urgente ? undefined : titulo} tabIndex={-1} className="etiqueta text-acento">
            Vaya a
          </h2>
          <p className="text-2xl leading-snug font-extrabold sm:text-3xl">{ruta.autoridad}</p>
          <p className="font-semibold text-acento">{ruta.costo}</p>
          {lectura.disponible && (
            <button
              type="button"
              onClick={() => (lectura.leyendo ? lectura.detener() : void lectura.leer())}
              aria-pressed={lectura.leyendo}
              className="boton-claro mt-4"
            >
              {lectura.leyendo ? "Parar la lectura" : "Léamelo"}
            </button>
          )}
        </div>
      </section>

      <div className="contenedor flex flex-col gap-5 py-10">
        {derivado && <p className="tarjeta border-2 border-borde-fuerte">{AVISO_DERIVACION}</p>}

        <section className="tarjeta">
          <h2 className="tarjeta-titulo">Qué llevar y qué hacer</h2>
          <h3 className="mt-3 font-bold">Qué hacer</h3>
          <ol className="mt-2 list-decimal space-y-2 pl-6 marker:font-bold marker:text-enlace">
            {ruta.pasos.map((p) => (
              <li key={p} className="pl-1">
                {p}
              </li>
            ))}
          </ol>
          {ruta.documentos.length > 0 && (
            <>
              <h3 className="mt-4 font-bold">Qué llevar</h3>
              <ListaChevron items={ruta.documentos} />
            </>
          )}
        </section>

        {(ruta.conciliacion_texto || ruta.alternativas.length > 0) && (
          <section className="tarjeta">
            <h2 className="tarjeta-titulo">Antes de demandar</h2>
            {ruta.conciliacion_texto && <p className="mt-3">{ruta.conciliacion_texto}</p>}
            {ruta.alternativas.length > 0 && (
              <>
                <h3 className="mt-4 font-bold">Otras opciones</h3>
                <ListaChevron items={ruta.alternativas} />
              </>
            )}
          </section>
        )}

        <section className="tarjeta">
          <h2 className="tarjeta-titulo">Por qué y normas</h2>
          <p className="mt-3">{ruta.por_que}</p>
          {ruta.normas.length > 0 && (
            <ul className="mt-4 space-y-2">
              {ruta.normas.map((n) => (
                <li key={n.cita} className="flex gap-3">
                  <span aria-hidden="true" className="font-bold text-enlace">
                    &gt;
                  </span>
                  {n.url ? (
                    <a href={n.url} target="_blank" rel="noopener noreferrer" className="enlace">
                      {n.cita}
                    </a>
                  ) : (
                    <span>{n.cita}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
          {!ruta.validado && (
            <p className="mt-5 inline-block rounded-full border-2 border-borde-fuerte px-4 py-1 text-sm font-semibold">
              Ruta en revisión jurídica
            </p>
          )}
        </section>

        <section className="rounded-[20px] bg-aviso p-6 text-sobre-aviso">
          <h2 className="text-xl font-extrabold">{HABLA_CON_PERSONA.titulo}</h2>
          <p className="mt-2">{HABLA_CON_PERSONA.texto}</p>
        </section>

        <p className="text-base text-texto-suave">{AVISO_ORIENTACION}</p>

        {relacionadas}

        <button type="button" onClick={onReiniciar} className="boton-principal mt-2">
          Consultar otro problema
        </button>
      </div>
    </article>
  );
}
