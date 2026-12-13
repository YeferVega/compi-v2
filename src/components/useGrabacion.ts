"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { elegirMimeGrabacion, interpretarTranscripcion } from "@/components/grabacion";
import { registrarAlSalir } from "@/components/cartilla/salir";
import { useDictado } from "@/components/useVoz";

const sinSuscripcion = () => () => {};

/** Tope de una grabación: el servidor acepta unos 60 s (5 MB). */
const MAX_MS = 60_000;

const MENSAJE_LIMITE = "Hay muchas consultas ahora. Escriba su caso o use el micrófono del teclado.";

export type EstadoGrabacion = "listo" | "grabando" | "transcribiendo";

/**
 * Habla → texto. Graba con MediaRecorder y transcribe en el servidor (/api/transcribir).
 * Si el servidor no tiene voz (501) o el navegador no puede grabar, usa el dictado
 * del navegador (Web Speech); si tampoco hay, la persona escribe o usa el teclado.
 */
export function useGrabacion(alTerminar: (texto: string) => void, alPasarAlTeclado?: () => void) {
  const dictado = useDictado(alTerminar);
  const [estado, setEstado] = useState<EstadoGrabacion>("listo");
  const [error, setError] = useState<string | null>(null);
  /** El navegador negó el micrófono (la persona lo bloqueó): se muestran pasos para permitirlo. */
  const [bloqueado, setBloqueado] = useState(false);
  const [servidorSinVoz, setServidorSinVoz] = useState(false);
  const grabador = useRef<MediaRecorder | null>(null);
  const tope = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Tras "Salir rápido" lo grabado se descarta: no se transcribe ni se envía. */
  const descartar = useRef(false);

  // En el servidor es false; en el cliente se lee sin romper la hidratación.
  const hayGrabador = useSyncExternalStore(
    sinSuscripcion,
    () => "MediaRecorder" in window && Boolean(navigator.mediaDevices?.getUserMedia),
    () => false,
  );
  const puedeGrabar = hayGrabador && !servidorSinVoz;

  const enviar = useCallback(
    async (audio: Blob) => {
      setEstado("transcribiendo");
      try {
        const form = new FormData();
        form.append("audio", audio, "grabacion");
        const r = await fetch("/api/transcribir", { method: "POST", body: form });
        const resultado = interpretarTranscripcion(r.status, await r.json().catch(() => null));
        if (resultado.tipo === "texto") alTerminar(resultado.texto);
        else if (resultado.tipo === "sin_servidor") {
          setServidorSinVoz(true);
          setError(dictado.disponible ? "Toque de nuevo el micrófono para dictar." : "Escriba su caso o use el micrófono del teclado.");
        } else if (resultado.tipo === "limite") {
          // Sin reintento automático: la persona sigue por escrito.
          setError(MENSAJE_LIMITE);
          alPasarAlTeclado?.();
        } else setError(resultado.mensaje);
      } catch {
        setError("Sin conexión. Intente de nuevo o escriba su caso.");
      } finally {
        setEstado("listo");
      }
    },
    [alTerminar, alPasarAlTeclado, dictado.disponible],
  );

  const detener = useCallback(() => {
    if (tope.current) clearTimeout(tope.current);
    if (grabador.current?.state === "recording") grabador.current.stop();
    dictado.detener();
  }, [dictado]);

  const iniciar = useCallback(async () => {
    setError(null);
    setBloqueado(false);
    descartar.current = false;
    if (!puedeGrabar) {
      if (dictado.disponible) dictado.iniciar();
      else setError("Su teléfono no permite grabar aquí. Use el micrófono del teclado.");
      return;
    }
    const mime = elegirMimeGrabacion((m) => MediaRecorder.isTypeSupported(m));
    try {
      const flujo = await navigator.mediaDevices.getUserMedia({ audio: true });
      const g = mime ? new MediaRecorder(flujo, { mimeType: mime }) : new MediaRecorder(flujo);
      const partes: Blob[] = [];
      g.ondataavailable = (e) => e.data.size > 0 && partes.push(e.data);
      g.onstop = () => {
        flujo.getTracks().forEach((t) => t.stop());
        if (descartar.current) return;
        void enviar(new Blob(partes, { type: g.mimeType || mime || "audio/webm" }));
      };
      grabador.current = g;
      g.start();
      setEstado("grabando");
      tope.current = setTimeout(detener, MAX_MS);
    } catch (e) {
      if (e instanceof DOMException && (e.name === "NotAllowedError" || e.name === "SecurityError")) setBloqueado(true);
      else setError("Para hablar, permita el uso del micrófono.");
      setEstado("listo");
    }
  }, [puedeGrabar, dictado, enviar, detener]);

  // Solo al desmontar: `detener` cambia en cada render y cortaría la grabación recién iniciada.
  const detenerAlSalir = useRef(detener);
  useEffect(() => {
    detenerAlSalir.current = detener;
  });
  useEffect(() => () => detenerAlSalir.current(), []);
  // Salir rápido corta la grabación y el dictado sin transcribir nada.
  useEffect(
    () =>
      registrarAlSalir(() => {
        descartar.current = true;
        detenerAlSalir.current();
      }),
    [],
  );

  return {
    disponible: puedeGrabar || dictado.disponible,
    estado: dictado.escuchando ? ("grabando" as const) : estado,
    error: error ?? dictado.error,
    bloqueado,
    /** Corta la grabación sin transcribir nada ("Prefiero escribir"). */
    cancelar: () => {
      descartar.current = true;
      detener();
      setEstado("listo");
    },
    iniciar,
    detener,
  };
}
