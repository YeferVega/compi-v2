"use client";

import { useEffect, useReducer, useRef, useState, type ReactNode } from "react";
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
import { PantallaInicio, PieInicio } from "@/components/cartilla/PantallaInicio";
import { PantallaUrgente } from "@/components/cartilla/PantallaUrgente";
import { PantallaRemision } from "@/components/cartilla/PantallaRemision";
import { PantallaTarjeta, PieTarjeta } from "@/components/cartilla/PantallaTarjeta";
import { PantallaPregunta, PiePregunta } from "@/components/cartilla/PantallaPregunta";
import { pictogramaDeSituacion } from "@/components/cartilla/situaciones";
import { crearDetectorShift, registrarAlSalir, salirRapido } from "@/components/cartilla/salir";
import type { EstadoGrabacion } from "@/components/useGrabacion";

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
  const respuestaRef = useRef<HTMLTextAreaElement>(null);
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
      if (detectar(e.key, e.timeStamp, e.repeat)) salirRapido();
    };
    window.addEventListener("keydown", alTecla);
    return () => window.removeEventListener("keydown", alTecla);
  }, []);

  const envolver = (contenido: ReactNode, pie?: ReactNode) => (
    <Marco franjaDerecha={<BotonSalirRapido />} pie={pie}>
      {contenido}
    </Marco>
  );

  const estadoVivo = (
    <p role="status" className="mt-2 min-h-[1.5em] font-bold text-primary">
      {cargando
        ? "Buscando a dónde ir…"
        : estadoVoz === "grabando"
          ? "Grabando…"
          : estadoVoz === "transcribiendo"
            ? "Pasando su voz a texto…"
            : ""}
    </p>
  );
  const mensajeError = error && (
    <div className="mt-2">
      <MensajeError>{error}</MensajeError>
    </div>
  );

  if (pantalla.tipo === "ruta") {
    const r = pantalla.respuesta;
    const reiniciar = () => enviar({ tipo: "REINICIAR" });
    // La urgencia tiene prioridad sobre la derivación (CA5).
    if (r.urgente) {
      return (
        <Marco franjaDerecha={<BotonSalirRapido />} discreto sinPie>
          <PantallaUrgente tituloRef={titulo} respuesta={r} onReiniciar={reiniciar} />
        </Marco>
      );
    }
    if (r.derivado) {
      return envolver(<PantallaRemision tituloRef={titulo} respuesta={r} />, <PieTarjeta onReiniciar={reiniciar} />);
    }
    const consulta = consultaRelacionadas(r);
    return envolver(
      <PantallaTarjeta
        tituloRef={titulo}
        respuesta={r}
        relacionadas={consulta !== null && relacionadas ? relacionadas(consulta) : undefined}
        onReiniciar={reiniciar}
      />,
      <PieTarjeta onReiniciar={reiniciar} />,
    );
  }

  if (pantalla.tipo === "pregunta") {
    return envolver(
      <PantallaPregunta
        tituloRef={titulo}
        respuestaRef={respuestaRef}
        pregunta={pantalla.pregunta}
        numero={estado.respuestas.length + 1}
        pictograma={pictogramaDeSituacion(estado.texto)}
        respuesta={respuestaEscrita}
        cargando={cargando}
        estadoVivo={estadoVivo}
        mensajeError={mensajeError}
        onEscribir={setRespuestaEscrita}
        onAgregar={(t) => setRespuestaEscrita((antes) => (antes.trim() ? `${antes.trim()} ${t}` : t).slice(0, 500))}
        onResponder={() => {
          enviar({ tipo: "RESPONDER", valor: respuestaEscrita });
          setRespuestaEscrita("");
        }}
        onNoSe={() => {
          enviar({ tipo: "RESPONDER", valor: "No sé" });
          setRespuestaEscrita("");
        }}
        onEstadoVoz={setEstadoVoz}
      />,
      <PiePregunta deshabilitado={cargando || !respuestaEscrita.trim()} />,
    );
  }

  return envolver(
    <PantallaInicio
      tituloRef={titulo}
      relatoRef={relatoRef}
      texto={estado.texto}
      cargando={cargando}
      estadoVivo={estadoVivo}
      mensajeError={mensajeError}
      onEscribir={(texto) => enviar({ tipo: "ESCRIBIR", texto })}
      onAgregar={(texto) => enviar({ tipo: "AGREGAR_TEXTO", texto })}
      onEnviar={() => enviar({ tipo: "ENVIAR" })}
      onSituacion={(texto) => {
        enviar({ tipo: "ESCRIBIR", texto });
        enviar({ tipo: "ENVIAR" });
      }}
      onEstadoVoz={setEstadoVoz}
    />,
    <PieInicio cargando={cargando} />,
  );
}
