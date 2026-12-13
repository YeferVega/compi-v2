"use client";

import { useEffect, useState } from "react";
import { codigoDeRuta, rutaDeEnlace } from "@/domain/codigos-ruta";
import {
  AVISO_TELEFONO_COMPARTIDO,
  TITULO_DISCRETO,
  enlaceWhatsApp,
  textoDiscreto,
  textoWhatsApp,
  type RutaParaCompartir,
} from "@/domain/texto-compartir";
import { claseBoton } from "./boton";
import { Pictograma, type NombrePictograma } from "./Pictograma";
import { registrarAlSalir } from "./salir";

type Accion = "copiar" | "qr" | "imprimir" | "whatsapp";

interface GuardarRutaProps {
  readonly ruta: RutaParaCompartir & { readonly id: string };
  /** Versión para la ruta de violencia: solo datos de contacto, sin enlace, QR ni impresión de la ruta, y con aviso antes de copiar o enviar. */
  readonly discreto?: boolean;
  /** Cómo ir a otra página (por defecto, el navegador). Se inyecta en las pruebas. */
  readonly irA?: (url: string) => void;
}

const MARCA_IMPRIMIR = "#imprimir";
const ESTILO_BOTON = claseBoton({ variante: "contorno", tamano: "secundario" });

function irPorDefecto(url: string) {
  window.location.assign(url);
}

/**
 * Llevarse la ruta: enlace fijo, código QR, hoja para imprimir y WhatsApp.
 * Solo se comparte la ruta general (R1, R6): nada de lo que la persona contó, y nada se guarda en el teléfono.
 */
export function GuardarRuta({ ruta, discreto = false, irA = irPorDefecto }: GuardarRutaProps) {
  const codigo = codigoDeRuta(ruta.id);
  const [pendiente, setPendiente] = useState<Accion | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [aviso, setAviso] = useState("");

  // Salida rápida: el QR sale de la memoria.
  useEffect(() => registrarAlSalir(() => setQr(null)), []);

  // Llegada desde la tarjeta con "Imprimir": ya estamos en la hoja de la ruta.
  useEffect(() => {
    if (!codigo || discreto) return;
    if (window.location.pathname === rutaDeEnlace(codigo) && window.location.hash === MARCA_IMPRIMIR) {
      window.history.replaceState(null, "", rutaDeEnlace(codigo));
      window.print();
    }
  }, [codigo, discreto]);

  if (!codigo) return null;
  const enlace = () => `${window.location.origin}${rutaDeEnlace(codigo)}`;

  async function ejecutar(accion: Accion) {
    setPendiente(null);
    if (!codigo) return;
    const url = enlace();
    if (accion === "copiar") {
      try {
        await navigator.clipboard.writeText(discreto ? textoDiscreto(ruta) : url);
        setAviso(discreto ? "Datos copiados." : "Enlace copiado.");
      } catch {
        setAviso("No se pudo copiar. Puede copiarlo desde el código QR.");
      }
    } else if (accion === "qr") {
      try {
        const { default: QRCode } = await import("qrcode");
        setQr(await QRCode.toDataURL(url, { margin: 2, width: 240 }));
        setAviso("");
      } catch {
        setAviso("No se pudo crear el código QR.");
      }
    } else if (accion === "whatsapp") {
      const texto = discreto ? textoDiscreto(ruta) : textoWhatsApp(ruta, url);
      window.open(enlaceWhatsApp(texto), "_blank", "noopener,noreferrer");
    } else if (window.location.pathname === rutaDeEnlace(codigo)) {
      window.print();
    } else {
      irA(`${rutaDeEnlace(codigo)}${MARCA_IMPRIMIR}`);
    }
  }

  // Compartir sin confirmar solo en la versión normal; en la discreta se avisa primero.
  const pedir = (accion: Accion) => (discreto ? setPendiente(accion) : void ejecutar(accion));
  const boton = (accion: Accion, texto: string, icono: NombrePictograma) => (
    <button type="button" onClick={() => pedir(accion)} className={ESTILO_BOTON}>
      <Pictograma nombre={icono} tamano={24} />
      {texto}
    </button>
  );

  return (
    <section aria-labelledby="guardar-titulo" className="no-imprimir mt-6">
      <h2 id="guardar-titulo" className="font-extrabold">
        {discreto ? TITULO_DISCRETO : "Llévese su ruta"}
      </h2>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {boton("copiar", discreto ? "Copiar datos de contacto" : "Copiar enlace", "copiar")}
        {!discreto && boton("qr", "Ver código QR", "qr")}
        {!discreto && boton("imprimir", "Imprimir o guardar en PDF", "imprimir")}
        {boton("whatsapp", "Enviar por WhatsApp", "enviar")}
      </div>

      {pendiente && (
        <div role="alert" className="mt-4 rounded-md border-2 border-tinta p-4">
          <p className="font-bold">{AVISO_TELEFONO_COMPARTIDO}</p>
          <div className="mt-3 flex flex-col gap-3">
            <button type="button" onClick={() => void ejecutar(pendiente)} className={claseBoton()}>
              Entiendo, continuar
            </button>
            <button type="button" onClick={() => setPendiente(null)} className={ESTILO_BOTON}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      <p role="status" className="mt-3">
        {aviso}
      </p>

      {qr && !discreto && (
        <figure className="mt-4 flex flex-col items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- data: generado aquí, no hay nada que optimizar */}
          <img src={qr} width={240} height={240} alt="Código QR para abrir su ruta en otro teléfono" />
          <figcaption className="break-all text-center">{enlace()}</figcaption>
        </figure>
      )}
    </section>
  );
}
