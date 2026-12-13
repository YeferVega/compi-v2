"use client";

import { useEffect, useReducer, useRef, useState, type FormEvent, type ReactNode } from "react";
import { BotonGrabar } from "@/components/BotonGrabar";
import { consultaRelacionadas } from "@/components/consulta-relacionadas";
import { MensajeError } from "@/components/Controles";
import {
  ESTADO_INICIAL,
  MENSAJE_SIN_CONEXION,
  interpretarOrientacion,
  reducir,
} from "@/components/orientador-estado";
import { CLAVE_AVISO } from "@/components/aviso-voz";
import { BotonSalirRapido } from "@/components/cartilla/BotonSalirRapido";
import { Marco } from "@/components/cartilla/Marco";
import { crearDetectorShift, registrarAlSalir, salirRapido } from "@/components/cartilla/salir";
import { TarjetaRuta } from "@/components/TarjetaRuta";
import type { EstadoGrabacion } from "@/components/useGrabacion";

const EJEMPLOS = [
  { etiqueta: "Arriendo", inicio: "Tengo un problema con el arriendo: " },
  { etiqueta: "Me deben plata", inicio: "Me deben plata: " },
  { etiqueta: "Cuota de alimentos", inicio: "Necesito la cuota de alimentos para mi hijo: " },
  { etiqueta: "Problema con un vecino", inicio: "Tengo un problema con un vecino: " },
];

const TIEMPO_MAXIMO_MS = 30_000;

/**
 * Las pantallas del PDF: contar el caso → pregunta aclaratoria (máx. 2, R3) → tarjeta.
 * Nada de lo que la persona escribe se guarda ni se registra (R6): vive solo en el estado.
 */
export function Orientador({ relacionadas }: { relacionadas?: (consulta: string) => ReactNode }) {
  const [estado, enviar] = useReducer(reducir, ESTADO_INICIAL);
  const { pantalla, peticion, error } = estado;
  const cargando = peticion !== null;
  const [respuestaEscrita, setRespuestaEscrita] = useState("");

  const [estadoVoz, setEstadoVoz] = useState<EstadoGrabacion>("listo");
  const titulo = useRef<HTMLHeadingElement>(null);
  const relatoRef = useRef<HTMLTextAreaElement>(null);
  const primera = useRef(true);

  // Al cambiar de pantalla, el foco va al título nuevo (la tarjeta lo hace por su cuenta).
  useEffect(() => {
    if (primera.current) {
      primera.current = false;
      return;
    }
    titulo.current?.focus();
  }, [pantalla.tipo]);

  // Una consulta a la red por cada petición abierta; si se reinicia o se desmonta, se corta.
  useEffect(() => {
    if (!peticion) return;
    const control = new AbortController();
    const señal = AbortSignal.any([control.signal, AbortSignal.timeout(TIEMPO_MAXIMO_MS)]);
    void (async () => {
      try {
        const r = await fetch("/api/orientar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ texto: peticion.texto, respuestas: peticion.respuestas }),
          signal: señal,
        });
        const lectura = interpretarOrientacion(r.status, await r.json().catch(() => null));
        if (control.signal.aborted) return;
        enviar(
          lectura.tipo === "respuesta"
            ? { tipo: "LLEGÓ", n: peticion.n, respuesta: lectura.respuesta }
            : { tipo: "FALLÓ", n: peticion.n, mensaje: lectura.mensaje },
        );
      } catch {
        if (!control.signal.aborted) enviar({ tipo: "FALLÓ", n: peticion.n, mensaje: MENSAJE_SIN_CONEXION });
      }
    })();
    return () => control.abort();
  }, [peticion]);

  // Salir rápido: borra lo que hay en memoria (y aborta la consulta en vuelo) y el consentimiento de voz.
  useEffect(() => registrarAlSalir(() => enviar({ tipo: "REINICIAR" })), []);
  useEffect(
    () =>
      registrarAlSalir(() => {
        window.localStorage.removeItem(CLAVE_AVISO);
      }),
    [],
  );
  // Callar la voz del teléfono, esté o no leyendo la tarjeta.
  useEffect(() => registrarAlSalir(() => window.speechSynthesis?.cancel()), []);
  // En computador, Shift 3 veces en 5 segundos también sale (como el componente de GOV.UK).
  useEffect(() => {
    const detectar = crearDetectorShift();
    const alTecla = (e: KeyboardEvent) => {
      if (detectar(e.key, e.timeStamp)) salirRapido();
    };
    window.addEventListener("keydown", alTecla);
    return () => window.removeEventListener("keydown", alTecla);
  }, []);

  const envolver = (contenido: ReactNode) => <Marco franjaDerecha={<BotonSalirRapido />}>{contenido}</Marco>;

  const estadoVivo = (
    <p role="status" className="min-h-[1.5em] font-semibold text-enlace">
      {cargando
        ? "Buscando a dónde ir…"
        : estadoVoz === "grabando"
          ? "Grabando…"
          : estadoVoz === "transcribiendo"
            ? "Pasando su voz a texto…"
            : ""}
    </p>
  );
  const mensajeError = error && <MensajeError>{error}</MensajeError>;

  if (pantalla.tipo === "ruta") {
    const consulta = consultaRelacionadas(pantalla.respuesta);
    return envolver(
      <TarjetaRuta
        respuesta={pantalla.respuesta}
        onReiniciar={() => enviar({ tipo: "REINICIAR" })}
        relacionadas={consulta !== null && relacionadas ? relacionadas(consulta) : undefined}
      />,
    );
  }

  if (pantalla.tipo === "pregunta") {
    return envolver(
      <form
        className="flex flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          enviar({ tipo: "RESPONDER", valor: respuestaEscrita });
          setRespuestaEscrita("");
        }}
      >
        <section className="banda-azul">
          <div className="contenedor flex flex-col gap-4 pt-10 pb-12">
            <p className="etiqueta text-sobre-banda-suave">Una pregunta para orientarle mejor</p>
            <h2 ref={titulo} tabIndex={-1} className="text-3xl leading-tight font-extrabold">
              {pantalla.pregunta}
            </h2>
          </div>
        </section>
        <div className="contenedor flex flex-col gap-5 py-10">
          <label htmlFor="respuesta" className="etiqueta text-enlace">
            Su respuesta
          </label>
          <input
            id="respuesta"
            value={respuestaEscrita}
            onChange={(e) => setRespuestaEscrita(e.target.value)}
            className="campo"
            autoComplete="off"
          />
          <button type="submit" disabled={cargando || !respuestaEscrita.trim()} className="boton-principal">
            Responder
          </button>
          <button
            type="button"
            disabled={cargando}
            onClick={() => {
              enviar({ tipo: "RESPONDER", valor: "No sé" });
              setRespuestaEscrita("");
            }}
            className="boton-contorno text-texto"
          >
            No sé
          </button>
          {estadoVivo}
          {mensajeError}
        </div>
      </form>,
    );
  }

  function enviarRelato(e: FormEvent) {
    e.preventDefault();
    enviar({ tipo: "ENVIAR" });
  }

  return envolver(
    <div className="flex flex-1 flex-col">
      <form className="flex flex-col" onSubmit={enviarRelato}>
        <section className="banda-azul">
          <div className="contenedor flex flex-col gap-6 pt-10 pb-12">
            <h2 ref={titulo} tabIndex={-1} className="titular">
              Cuéntenos qué le pasó
            </h2>
            <p className="text-xl">
              Con sus propias palabras. Le decimos <strong className="font-bold text-acento">a qué entidad ir</strong> y
              qué llevar.
            </p>
            <BotonGrabar
              onTexto={(t) => enviar({ tipo: "AGREGAR_TEXTO", texto: t })}
              campoRef={relatoRef}
              onEstado={setEstadoVoz}
            />
          </div>
        </section>

        <div className="contenedor flex flex-col gap-5 pt-10 pb-12">
          <label htmlFor="relato" className="etiqueta text-enlace">
            O escríbalo aquí
          </label>
          <textarea
            id="relato"
            ref={relatoRef}
            value={estado.texto}
            onChange={(e) => enviar({ tipo: "ESCRIBIR", texto: e.target.value })}
            rows={4}
            maxLength={2000}
            aria-describedby="aviso-privacidad"
            className="campo"
          />
          <p id="aviso-privacidad" className="-mt-2 text-base text-texto-suave">
            No escriba nombres, cédulas ni direcciones.
          </p>

          <button type="submit" disabled={cargando} className="boton-principal">
            Buscar a dónde ir
          </button>
          {estadoVivo}
          {mensajeError}

          <fieldset className="mt-2">
            <legend className="etiqueta text-enlace">O empiece con un tema</legend>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {EJEMPLOS.map((ej) => (
                <button
                  key={ej.etiqueta}
                  type="button"
                  className="opcion"
                  onClick={() => enviar({ tipo: "ESCRIBIR", texto: ej.inicio })}
                >
                  <span aria-hidden="true" className="font-bold">
                    &gt;
                  </span>
                  {ej.etiqueta}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      </form>
    </div>,
  );
}
