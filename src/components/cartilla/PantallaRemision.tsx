"use client";

import type { RefObject } from "react";
import { AVISO_DERIVACION, AVISO_ORIENTACION, HABLA_CON_PERSONA } from "@/components/contenido-fijo";
import { PorQueCamino } from "./PorQueCamino";
import { SitiosCercanos } from "./SitiosCercanos";
import { BotonLeer } from "./BotonLeer";
import { GuardarRuta } from "./GuardarRuta";
import { Pictograma } from "./Pictograma";
import { ListaDePasos, ListaParaLlevar, type RespuestaRuta } from "./PantallaTarjeta";
import { Resaltado, Rotulo } from "./Rotulo";

interface PantallaRemisionProps {
  readonly tituloRef: RefObject<HTMLHeadingElement | null>;
  readonly respuesta: RespuestaRuta;
}

/** Sin certeza no se adivina: se remite a una persona real, sin culpa (R4). Sin preguntas relacionadas (R11). */
export function PantallaRemision({ tituloRef, respuesta }: PantallaRemisionProps) {
  const { ruta } = respuesta;
  return (
    <article aria-labelledby="remision-titulo">
      <h1 id="remision-titulo" ref={tituloRef} tabIndex={-1} className="text-titulo leading-tight font-extrabold">
        Una persona puede ayudarle <Resaltado>gratis</Resaltado>
      </h1>
      <p className="mt-3">{AVISO_DERIVACION}</p>
      <BotonLeer ruta={ruta} extra="mt-4" />
      <PorQueCamino explicacion={ruta.explicacion} />

      <section className="mt-7 border-t-2 border-tinta pt-6">
        <Rotulo pictograma="persona">{HABLA_CON_PERSONA.titulo}</Rotulo>
        <p className="mt-2">{HABLA_CON_PERSONA.texto}</p>
        <ul className="mt-4 flex flex-col gap-4">
          {HABLA_CON_PERSONA.opciones.map((o) => (
            <li key={o.nombre} className="flex gap-3">
              <Pictograma nombre="persona" />
              <div>
                <p className="font-extrabold">{o.nombre}</p>
                <p className="text-suave">{o.descripcion}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-7 rounded-md border-2 border-tinta p-4">
        <Rotulo pictograma="lleva">Qué llevar y qué hacer</Rotulo>
        <p className="mt-2 font-bold">{ruta.autoridad}</p>
        <p className="mt-1">{ruta.costo}</p>
        <h3 className="mt-3 font-bold">Qué hacer</h3>
        <ListaDePasos pasos={ruta.pasos} />
        {ruta.documentos.length > 0 && (
          <>
            <h3 className="mt-4 font-bold">Qué llevar</h3>
            <ListaParaLlevar documentos={ruta.documentos} />
          </>
        )}
      </section>

      <SitiosCercanos tipos={ruta.sitios} />

      <p className="mt-6 text-suave">{AVISO_ORIENTACION}</p>
      <GuardarRuta ruta={ruta} />
    </article>
  );
}
