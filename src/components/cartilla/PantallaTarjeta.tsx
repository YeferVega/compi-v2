"use client";

import { useState, type ReactNode, type RefObject } from "react";
import { AVISO_ORIENTACION, HABLA_CON_PERSONA } from "@/components/contenido-fijo";
import { ETIQUETA_PUERTA } from "@/domain/puertas";
import type { RespuestaPublica } from "@/domain/respuesta-publica";
import { BotonLeer } from "./BotonLeer";
import { claseBoton } from "./boton";
import { GuardarRuta } from "./GuardarRuta";
import { Desplegable } from "./Desplegable";
import { PorQueCamino } from "./PorQueCamino";
import { SitiosCercanos } from "./SitiosCercanos";
import { Pictograma } from "./Pictograma";
import { Resaltado, Rotulo } from "./Rotulo";
import { Redactor } from "./Redactor";
import { pictogramaDeRuta } from "./situaciones";
import { fechaEnPalabras, ID_AYUDA_PERSONA, TEXTOS_TARJETA as T } from "./textos-tarjeta";

export type RespuestaRuta = Extract<RespuestaPublica, { tipo: "ruta" }>;

const PALABRA_CLAVE = /conciliaci[óo]n|conciliar/i;

/** Resalta UNA palabra (la primera) que la persona no puede pasar por alto antes de demandar. */
function TextoConciliacion({ texto }: { readonly texto: string }) {
  const hallazgo = PALABRA_CLAVE.exec(texto);
  if (!hallazgo) return <p className="mt-2">{texto}</p>;
  const fin = hallazgo.index + hallazgo[0].length;
  return (
    <p className="mt-2">
      {texto.slice(0, hallazgo.index)}
      <Resaltado>{hallazgo[0]}</Resaltado>
      {texto.slice(fin)}
    </p>
  );
}

/** Lista para marcar lo que ya se tiene. Solo vive en memoria: nada se guarda. */
export function ListaParaLlevar({ documentos }: { readonly documentos: readonly string[] }) {
  const [listos, setListos] = useState<ReadonlySet<number>>(new Set());
  const alternar = (i: number) =>
    setListos((antes) => {
      const nuevo = new Set(antes);
      if (nuevo.has(i)) nuevo.delete(i);
      else nuevo.add(i);
      return nuevo;
    });
  return (
    <ul className="flex flex-col gap-1">
      {documentos.map((d, i) => (
        <li key={d}>
          <label className="flex min-h-12 cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              className="size-6 shrink-0 accent-primary"
              checked={listos.has(i)}
              onChange={() => alternar(i)}
            />
            <span className={listos.has(i) ? "text-suave line-through" : ""}>{d}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}

export function ListaDePasos({ pasos }: { readonly pasos: readonly string[] }) {
  return (
    <ol className="mt-2 flex list-decimal flex-col gap-2 pl-6">
      {pasos.map((p) => (
        <li key={p}>{p}</li>
      ))}
    </ol>
  );
}

interface PantallaTarjetaProps {
  readonly tituloRef: RefObject<HTMLHeadingElement | null>;
  readonly respuesta: RespuestaRuta;
  /** Hueco de las preguntas frecuentes; el padre no lo pasa si la ruta es urgente o derivada. */
  readonly relacionadas?: ReactNode;
  /** Vuelve al inicio (la misma acción de "Consultar otro problema"). Sin ella no se muestra el botón. */
  readonly onReiniciar?: () => void;
}

/**
 * Tarjeta de la ruta (R1: solo datos de la ruta; el `resumen` del modelo no se muestra).
 * Orden de la constitución §3: Vaya a, Qué llevar y qué hacer, Antes de demandar, Por qué y normas,
 * Habla con una persona, aviso de orientación y preguntas relacionadas.
 */
export function PantallaTarjeta({ tituloRef, respuesta, relacionadas, onReiniciar }: PantallaTarjetaProps) {
  const { ruta } = respuesta;
  const revisada = ruta.fecha_revision ? fechaEnPalabras(ruta.fecha_revision) : null;
  return (
    <article aria-labelledby="tarjeta-titulo">
      <section className="mb-5 rounded-md border-2 border-accent p-4">
        <p className="font-bold">
          {T.entendimos} {ruta.problema}
        </p>
        <p className="mt-2">
          {T.puerta} {ETIQUETA_PUERTA[ruta.puerta]}
        </p>
        {ruta.puertas_alternativas.length > 0 && (
          <p className="mt-1 text-suave">
            {T.tambienPuedeIr} {ruta.puertas_alternativas.map((p) => ETIQUETA_PUERTA[p]).join(", ")}
          </p>
        )}
        <div className="mt-3 flex flex-col items-start gap-1">
          {onReiniciar && (
            <button type="button" onClick={onReiniciar} className={claseBoton({ variante: "enlace", alinear: "inicio" })}>
              {T.noEsSuCaso}
            </button>
          )}
          <a href={`#${ID_AYUDA_PERSONA}`} className={claseBoton({ variante: "enlace", alinear: "inicio" })}>
            {T.hableConPersona}
          </a>
        </div>
      </section>
      <div className="flex items-start gap-3">
        <Pictograma nombre={pictogramaDeRuta(ruta.id)} tamano={40} className="mt-0.5 text-cobalto" />
        <div>
          <h2 className="font-bold text-suave">Vaya a</h2>
          <h1
            id="tarjeta-titulo"
            ref={tituloRef}
            tabIndex={-1}
            className="text-titulo leading-tight font-extrabold text-balance"
          >
            {ruta.autoridad}
          </h1>
          <p className="mt-2 font-bold">{ruta.costo}</p>
          <BotonLeer ruta={ruta} extra="mt-4" />
        </div>
      </div>
      <PorQueCamino explicacion={ruta.explicacion} extra="mt-5" />

      <section className="mt-7 rounded-md border-2 border-tinta p-4">
        <Rotulo pictograma="lleva">Qué llevar y qué hacer</Rotulo>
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

      <Redactor ruta={ruta} />

      {(ruta.conciliacion_texto || ruta.alternativas.length > 0) && (
        <section className="mt-5 rounded-md border-2 border-tinta p-4">
          <Rotulo pictograma="antes">Antes de demandar</Rotulo>
          {ruta.conciliacion_texto && <TextoConciliacion texto={ruta.conciliacion_texto} />}
          {ruta.alternativas.length > 0 && (
            <>
              <h3 className="mt-4 font-bold">Otras opciones</h3>
              <ul className="mt-2 flex list-disc flex-col gap-2 pl-6">
                {ruta.alternativas.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      <div className="mt-7 border-b-2 border-tinta">
        <Desplegable titulo="Por qué y normas" pictograma="porque">
          <p>{ruta.por_que}</p>
          {ruta.normas.length > 0 && (
            <ul className="mt-3 flex flex-col gap-1">
              {ruta.normas.map((n) => (
                <li key={n.cita}>
                  {n.url ? (
                    <a
                      href={n.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={claseBoton({ variante: "enlace", alinear: "inicio" })}
                    >
                      {n.cita}
                    </a>
                  ) : (
                    <span className="text-suave">{n.cita}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
          {!ruta.validado && (
            <p className="mt-4 inline-block rounded-md border-2 border-tinta px-3 py-1 font-bold">
              Ruta en revisión jurídica
            </p>
          )}
          {revisada && <p className="mt-4 text-suave">{T.revisada} {revisada}</p>}
        </Desplegable>
        <div id={ID_AYUDA_PERSONA}>
        <Desplegable titulo={HABLA_CON_PERSONA.titulo} pictograma="persona" abierto={!ruta.validado}>
          {!ruta.validado && <p className="mb-3">{HABLA_CON_PERSONA.enRevision}</p>}
          <p>{HABLA_CON_PERSONA.texto}</p>
        </Desplegable>
        </div>
      </div>

      <p className="mt-6 text-suave">{AVISO_ORIENTACION}</p>
      <GuardarRuta ruta={ruta} />
      {relacionadas}
    </article>
  );
}

export function PieTarjeta({ onReiniciar }: { readonly onReiniciar: () => void }) {
  return (
    <button type="button" onClick={onReiniciar} className={claseBoton()}>
      Consultar otro problema
    </button>
  );
}
