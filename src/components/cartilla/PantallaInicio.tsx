"use client";

import { useEffect, useId, useRef, type FormEvent, type ReactNode, type RefObject } from "react";
import { BotonGrabar } from "@/components/BotonGrabar";
import { CUIDADO_DATOS } from "@/components/contenido-fijo";
import type { EstadoGrabacion } from "@/components/useGrabacion";
import { claseBoton } from "./boton";
import { Desplegable } from "./Desplegable";
import { Pictograma } from "./Pictograma";
import { Resaltado } from "./Rotulo";
import { SITUACION_DANO, SITUACIONES } from "./situaciones";

export const LIMITE_RELATO = 2000;
const AVISO_LIMITE = 100;

interface PantallaInicioProps {
  readonly tituloRef: RefObject<HTMLHeadingElement | null>;
  readonly relatoRef: RefObject<HTMLTextAreaElement | null>;
  readonly texto: string;
  readonly cargando: boolean;
  /** Región de estado y mensaje de error que arma el Orientador (una sola región `status`). */
  readonly estadoVivo: ReactNode;
  readonly mensajeError: ReactNode;
  readonly onEscribir: (texto: string) => void;
  readonly onAgregar: (texto: string) => void;
  readonly onEnviar: () => void;
  readonly onSituacion: (texto: string) => void;
  readonly onEstadoVoz: (estado: EstadoGrabacion) => void;
  /** false: el micrófono primero; true: la caja de texto (la persona prefirió escribir o ya habló). */
  readonly escribiendo: boolean;
  readonly onEscribiendo: (escribiendo: boolean) => void;
}

export function PantallaInicio({
  tituloRef,
  relatoRef,
  texto,
  cargando,
  estadoVivo,
  mensajeError,
  onEscribir,
  onAgregar,
  onEnviar,
  onSituacion,
  onEstadoVoz,
  escribiendo,
  onEscribiendo,
}: PantallaInicioProps) {
  const ids = { titulo: useId(), ayuda: useId() };
  const restantes = LIMITE_RELATO - texto.length;
  // Al pasar a la caja (por "Prefiero escribir" o porque terminó de hablar), el cursor va ahí.
  const enfocar = useRef(false);
  useEffect(() => {
    if (escribiendo && enfocar.current) relatoRef.current?.focus();
    enfocar.current = false;
  }, [escribiendo, relatoRef]);
  const aEscribir = () => {
    enfocar.current = true;
    onEscribiendo(true);
  };
  const alDictar = (t: string) => {
    enfocar.current = true;
    onAgregar(t);
    onEscribiendo(true);
  };

  const botonDano = (
    <button
      type="button"
      disabled={cargando}
      onClick={() => onSituacion(SITUACION_DANO.etiqueta)}
      className={claseBoton({ variante: "opcion", tamano: "chip" })}
    >
      <Pictograma nombre={SITUACION_DANO.pictograma} />
      {SITUACION_DANO.etiqueta}
    </button>
  );
  const cuidadoDatos = (
    <div className="mt-6">
      <Desplegable titulo={CUIDADO_DATOS.titulo} pictograma="candado">
        {CUIDADO_DATOS.parrafos.map((t, i) => (
          <p key={t} className={i > 0 ? "mt-3" : undefined}>
            {t}
          </p>
        ))}
      </Desplegable>
    </div>
  );

  if (!escribiendo) {
    return (
      <form id="relato" onSubmit={(e) => e.preventDefault()} noValidate>
        <h1 ref={tituloRef} tabIndex={-1} className="text-titulo leading-tight font-extrabold">
          ¿Qué le está <Resaltado>pasando</Resaltado>?
        </h1>
        <div className="mt-6">
          <BotonGrabar variante="grande" onTexto={alDictar} campoRef={relatoRef} onEstado={onEstadoVoz} onEscribir={aEscribir} />
        </div>
        {estadoVivo}
        {mensajeError}
        <div className="mt-3">{botonDano}</div>
        <p className="mt-4 flex items-center gap-2 text-suave">
          <Pictograma nombre="candado" tamano={20} />
          No guardamos su voz.
        </p>
        {cuidadoDatos}
      </form>
    );
  }

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onEnviar();
  };

  return (
    <form id="relato" onSubmit={enviar} noValidate>
      <button
        type="button"
        onClick={() => onEscribiendo(false)}
        className={claseBoton({ variante: "enlace", extra: "mb-3" })}
      >
        <Pictograma nombre="izquierda" tamano={20} />
        Mejor hablar
      </button>
      <h1 id={ids.titulo} ref={tituloRef} tabIndex={-1} className="text-titulo leading-tight font-extrabold">
        Escriba qué le <Resaltado>pasa</Resaltado>
      </h1>
      <p id={ids.ayuda} className="mt-2 text-suave">
        Sin nombres, cédulas ni direcciones.
      </p>

      <div className="mt-4">
        <BotonGrabar onTexto={onAgregar} campoRef={relatoRef} onEstado={onEstadoVoz}>
          <textarea
            ref={relatoRef}
            aria-labelledby={ids.titulo}
            aria-describedby={ids.ayuda}
            value={texto}
            maxLength={LIMITE_RELATO}
            onChange={(e) => onEscribir(e.target.value)}
            placeholder="Ej.: El señor del arriendo no me devuelve el depósito…"
            rows={3}
            className="campo-renglones w-full resize-none rounded-md border-2 border-input bg-background px-3.5 pr-32 [field-sizing:content] placeholder:text-suave"
          />
        </BotonGrabar>
      </div>
      {estadoVivo}
      {mensajeError}
      {restantes <= AVISO_LIMITE && <p className="mt-2 text-suave">Le quedan {restantes} letras.</p>}

      <h2 className="mt-5 mb-2.5 font-bold">O toque uno:</h2>
      {/* Una columna bajo 480 px: cada situación en una sola línea se lee mejor que 2×2 en 3 o 4 líneas. */}
      <ul className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-2">
        {SITUACIONES.map((s) => (
          <li key={s.etiqueta}>
            <button
              type="button"
              disabled={cargando}
              onClick={() => onSituacion(s.etiqueta)}
              className={claseBoton({ variante: "opcion", tamano: "chip", extra: "h-full" })}
            >
              <Pictograma nombre={s.pictograma} />
              {s.etiqueta}
            </button>
          </li>
        ))}
        <li className="min-[480px]:col-span-2">{botonDano}</li>
      </ul>

      {cuidadoDatos}
    </form>
  );
}

export function PieInicio({ cargando }: { readonly cargando: boolean }) {
  return (
    <>
      <button type="submit" form="relato" disabled={cargando} aria-busy={cargando} className={claseBoton()}>
        {cargando ? "Un momento…" : "Ver a dónde ir"}
        {!cargando && <Pictograma nombre="derecha" tamano={24} />}
      </button>
      <p className="mt-2.5 text-center text-suave">No guardamos lo que usted escribe.</p>
    </>
  );
}
