"use client";

import { BotonLeer } from "./BotonLeer";
import { GuardarRuta } from "./GuardarRuta";
import type { RefObject } from "react";
import { NAVEGAR_SEGURO, URGENTE } from "@/components/contenido-fijo";
import { claseBoton } from "./boton";
import { Desplegable } from "./Desplegable";
import { PorQueCamino } from "./PorQueCamino";
import { SitiosCercanos } from "./SitiosCercanos";
import { ListaDePasos, type RespuestaRuta } from "./PantallaTarjeta";
import { Pictograma } from "./Pictograma";
import { Rotulo } from "./Rotulo";

interface PantallaUrgenteProps {
  readonly tituloRef: RefObject<HTMLHeadingElement | null>;
  readonly respuesta: RespuestaRuta;
  readonly onReiniciar: () => void;
}

/**
 * Ruta urgente, en el orden del diseño informado por el trauma: acogida, 123, líneas, ruta (pasos y qué llevar).
 * Sin pie fijo, sin preguntas y sin información relacionada. La salida rápida está siempre en la franja.
 */
export function PantallaUrgente({ tituloRef, respuesta, onReiniciar }: PantallaUrgenteProps) {
  const { ruta } = respuesta;
  const { emergencia } = URGENTE;
  return (
    <article aria-labelledby="urgente-titulo">
      <h1 id="urgente-titulo" ref={tituloRef} tabIndex={-1} className="text-titulo leading-tight font-extrabold">
        {ruta.mensaje_empatico ?? URGENTE.acogida}
      </h1>

      <a
        href={`tel:${emergencia.numero}`}
        className={claseBoton({ variante: "emergencia", hueco: 4, extra: "mt-5 font-normal" })}
      >
        <Pictograma nombre="telefono" tamano={32} />
        <span>
          <span className="block">{emergencia.antes}</span>
          <span className="block text-titulo leading-tight font-extrabold">{emergencia.accion}</span>
        </span>
      </a>

      {/* Lectura en voz alta: la tarjeta anterior la ofrecía también en urgencia. Va después del 123. */}
      <BotonLeer ruta={ruta} extra="mt-4" />
      <p className="mt-2 text-suave">{URGENTE.audifonos}</p>
      <PorQueCamino explicacion={ruta.explicacion} />

      <h2 className="mt-7 mb-3 font-bold">{URGENTE.lineasTitulo}</h2>
      <ul className="flex flex-col gap-2.5">
        {URGENTE.lineas.map((l) => (
          <li key={l.numero}>
            <a href={`tel:${l.numero}`} className={claseBoton({ variante: "opcion", extra: "font-normal" })}>
              <Pictograma nombre="telefono" />
              <span>
                <span className="block font-extrabold">{l.nombre}</span>
                <span className="block text-suave">{l.descripcion}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>

      {/* Solo los datos de contacto: sin enlace, QR ni impresión que delaten el tema (R6). */}
      <GuardarRuta ruta={ruta} discreto />

      <section className="mt-7 rounded-md border-2 border-tinta p-4">
        <Rotulo pictograma="comisaria">{ruta.autoridad}</Rotulo>
        <ListaDePasos pasos={ruta.pasos} />
        {ruta.documentos.length > 0 && (
          <>
            <p className="mt-4 font-bold">{URGENTE.llevar}</p>
            <ul className="mt-2 flex list-disc flex-col gap-2 pl-6">
              {ruta.documentos.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </>
        )}
      </section>

      <SitiosCercanos tipos={ruta.sitios} />

      <div className="mt-6 border-b-2 border-tinta">
        <Desplegable titulo={NAVEGAR_SEGURO.titulo} pictograma="candado">
          <p>{NAVEGAR_SEGURO.intro}</p>
          <ul className="mt-3 flex list-disc flex-col gap-2 pl-6">
            {NAVEGAR_SEGURO.consejos.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <p className="mt-3 text-suave">{NAVEGAR_SEGURO.cierre}</p>
        </Desplegable>
      </div>

      <button
        type="button"
        onClick={onReiniciar}
        className={claseBoton({ variante: "contorno", tamano: "secundario", extra: "mt-6" })}
      >
        {URGENTE.otroProblema}
      </button>
    </article>
  );
}
