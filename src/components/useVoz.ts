"use client";

import { registrarAlSalir } from "@/components/cartilla/salir";
import { textoParaLeer } from "@/domain/voz";
import type { RutaPublica } from "@/domain/respuesta-publica";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/* La Web Speech API no está en los tipos de TypeScript: solo lo que usamos. */
interface Reconocedor {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type ConstructorReconocedor = new () => Reconocedor;

function constructorReconocedor(): ConstructorReconocedor | undefined {
  const w = window as unknown as {
    SpeechRecognition?: ConstructorReconocedor;
    webkitSpeechRecognition?: ConstructorReconocedor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

const sinSuscripcion = () => () => {};

function useHayVoz() {
  return useSyncExternalStore(
    sinSuscripcion,
    () => Boolean(window.speechSynthesis),
    () => false,
  );
}

/** Dictado por voz. En iPhone sin soporte, el dictado del teclado sirve de respaldo. */
export function useDictado(alTerminar: (texto: string) => void) {
  const disponible = useSyncExternalStore(
    sinSuscripcion,
    () => Boolean(constructorReconocedor()),
    () => false,
  );
  const [escuchando, setEscuchando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reconocedor = useRef<Reconocedor | null>(null);

  const detener = useCallback(() => reconocedor.current?.stop(), []);

  const iniciar = useCallback(() => {
    const C = constructorReconocedor();
    if (!C) return;
    const r = new C();
    r.lang = "es-CO";
    r.interimResults = false;
    r.continuous = false;
    r.maxAlternatives = 1;
    r.onresult = (e) => {
      const texto = Array.from(e.results)
        .map((res) => res[0]?.transcript ?? "")
        .join(" ")
        .trim();
      if (texto) alTerminar(texto);
    };
    r.onerror = (e) => {
      setError(
        e.error === "not-allowed"
          ? "Para hablar, permita el uso del micrófono."
          : "No le entendimos. Intente de nuevo o escriba.",
      );
    };
    r.onend = () => setEscuchando(false);
    reconocedor.current = r;
    setError(null);
    setEscuchando(true);
    r.start();
  }, [alTerminar]);

  useEffect(() => () => reconocedor.current?.stop(), []);
  // Salir rápido descarta el dictado en curso: abort() no entrega un resultado final después de salir.
  useEffect(() => registrarAlSalir(() => reconocedor.current?.abort()), []);

  return { disponible, escuchando, error, iniciar, detener };
}

/** Prefiere una voz de Colombia, luego de Latinoamérica, luego cualquier español. */
function prepararFrase(texto: string): SpeechSynthesisUtterance {
  const u = new SpeechSynthesisUtterance(texto);
  u.lang = "es-CO";
  u.rate = 0.95; // un poco más pausado (guía de lenguaje claro, regla 21)
  const voces = window.speechSynthesis.getVoices();
  const voz =
    voces.find((v) => v.lang === "es-CO") ??
    voces.find((v) => ["es-419", "es-MX", "es-US"].includes(v.lang)) ??
    voces.find((v) => v.lang.startsWith("es"));
  if (voz) u.voice = voz;
  return u;
}

/** Lectura en voz alta de un texto (botón "Léamelo"). */
export function useLectura() {
  const disponible = useHayVoz();
  const [leyendo, setLeyendo] = useState(false);

  const detener = useCallback(() => {
    window.speechSynthesis?.cancel();
    setLeyendo(false);
  }, []);

  const leer = useCallback((texto: string) => {
    const s = window.speechSynthesis;
    s.cancel();
    const u = prepararFrase(texto);
    u.onend = () => setLeyendo(false);
    u.onerror = () => setLeyendo(false);
    setLeyendo(true);
    s.speak(u);
  }, []);

  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  // Salir rápido calla la voz del teléfono.
  useEffect(() => registrarAlSalir(() => window.speechSynthesis?.cancel()), []);

  return { disponible, leyendo, leer, detener };
}

/**
 * "Léamelo" de una ruta: primero la voz del servidor (/api/voz?ruta=); si responde 501, 429 o falla,
 * la voz del teléfono con el mismo texto de la ruta (R13). Sin ninguna de las dos, no hay botón.
 */
export function useLeerRuta(ruta: Pick<RutaPublica, "id" | "autoridad" | "pasos" | "documentos" | "conciliacion_texto" | "por_que" | "normas">) {
  const sintesis = useHayVoz();
  const lectura = useLectura();
  const [servidorListo, setServidorListo] = useState(false);
  const [leyendo, setLeyendo] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const url = `/api/voz?ruta=${encodeURIComponent(ruta.id)}`;

  // Sin voz en el teléfono, se averigua una vez si el servidor puede leer.
  useEffect(() => {
    if (sintesis) return;
    const control = new AbortController();
    fetch(url, { signal: control.signal })
      .then((r) => r.ok && setServidorListo(true))
      .catch(() => {});
    return () => control.abort();
  }, [sintesis, url]);

  const detener = useCallback(() => {
    audio.current?.pause();
    audio.current = null;
    lectura.detener();
    setLeyendo(false);
  }, [lectura]);

  const leer = useCallback(async () => {
    setLeyendo(true);
    try {
      const r = await fetch(url).catch(() => null);
      if (r?.ok) {
        const a = new Audio(URL.createObjectURL(await r.blob()));
        a.onended = () => setLeyendo(false);
        a.onerror = () => setLeyendo(false);
        audio.current = a;
        await a.play();
        return;
      }
    } catch {
      // cae a la voz del teléfono
    }
    if (sintesis) lectura.leer(textoParaLeer(ruta));
    else setLeyendo(false);
  }, [url, sintesis, lectura, ruta]);

  useEffect(() => () => audio.current?.pause(), []);
  // Salir rápido calla el audio del servidor.
  useEffect(
    () =>
      registrarAlSalir(() => {
        audio.current?.pause();
        audio.current = null;
      }),
    [],
  );

  return {
    disponible: sintesis || servidorListo,
    leyendo: leyendo || lectura.leyendo,
    leer,
    detener,
  };
}

/* ------------------------------------------------------------------ */
/* Lectura de toda la página, bloque por bloque y resaltando cada uno   */
/* ------------------------------------------------------------------ */

export type EstadoLector = "parado" | "leyendo" | "pausado";

const BLOQUES = "h1, h2, h3, p, li, label, legend, dt, dd, th, td, blockquote";
const CLASE_ACTUAL = "leyendo-ahora";

/** Los bloques visibles de la página, en orden. Si un bloque tiene otros adentro, se leen los de adentro. */
function bloquesLegibles(): HTMLElement[] {
  const raices = document.querySelectorAll("#contenido, footer");
  return Array.from(raices)
    .flatMap((r) => Array.from(r.querySelectorAll<HTMLElement>(BLOQUES)))
    .filter(
      (el) =>
        !el.closest('[aria-hidden="true"], [hidden], .no-leer') &&
        el.getClientRects().length > 0 &&
        el.innerText.trim() !== "" &&
        !el.querySelector(BLOQUES),
    );
}

function quitarResaltado() {
  document.querySelectorAll(`.${CLASE_ACTUAL}`).forEach((e) => e.classList.remove(CLASE_ACTUAL));
}

class LectorPagina {
  private bloques: HTMLElement[] = [];
  private indice = 0;
  private turno = 0; // invalida los avisos de frases canceladas
  private frase: SpeechSynthesisUtterance | null = null; // referencia viva: Chrome pierde el onend si se recolecta

  constructor(private avisar: (e: EstadoLector) => void) {}

  iniciar() {
    this.bloques = bloquesLegibles();
    this.leer(0);
  }

  pausar() {
    this.turno++;
    window.speechSynthesis.cancel();
    this.avisar("pausado");
  }

  continuar() {
    this.leer(this.indice);
  }

  parar() {
    this.turno++;
    window.speechSynthesis.cancel();
    quitarResaltado();
    this.avisar("parado");
  }

  private leer(i: number) {
    const s = window.speechSynthesis;
    const miTurno = ++this.turno;
    s.cancel();
    quitarResaltado();

    const el = this.bloques[i];
    if (!el || !el.isConnected) {
      this.avisar("parado");
      return;
    }
    this.indice = i;
    el.classList.add(CLASE_ACTUAL);
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "center", behavior: quieto ? "auto" : "smooth" });

    const u = prepararFrase(el.innerText.trim());
    u.onend = () => {
      if (this.turno === miTurno) this.leer(i + 1);
    };
    u.onerror = () => {
      // Otra lectura (por ejemplo "Léamelo") interrumpió esta.
      if (this.turno === miTurno) this.parar();
    };
    this.frase = u;
    this.avisar("leyendo");
    s.speak(u);
  }
}

/** Lee en voz alta la página, resalta lo que va leyendo y se detiene si cambia la pantalla. */
export function useLectorPagina() {
  const disponible = useHayVoz();
  const [estado, setEstado] = useState<EstadoLector>("parado");
  const lector = useRef<LectorPagina | null>(null);

  const obtener = useCallback(() => (lector.current ??= new LectorPagina(setEstado)), []);
  const iniciar = useCallback(() => obtener().iniciar(), [obtener]);
  const pausar = useCallback(() => obtener().pausar(), [obtener]);
  const continuar = useCallback(() => obtener().continuar(), [obtener]);
  const parar = useCallback(() => obtener().parar(), [obtener]);

  // Si la persona pasa a otra pantalla, la lectura anterior ya no sirve.
  useEffect(() => {
    if (estado === "parado") return;
    const main = document.getElementById("contenido");
    if (!main) return;
    const observador = new MutationObserver(() => parar());
    observador.observe(main, { childList: true });
    return () => observador.disconnect();
  }, [estado, parar]);

  useEffect(() => () => lector.current?.parar(), []);
  useEffect(() => registrarAlSalir(() => lector.current?.parar()), []);

  return { disponible, estado, iniciar, pausar, continuar, parar };
}
