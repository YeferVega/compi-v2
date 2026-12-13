"use client";

import { useEffect, useId, useMemo, useState } from "react";
import plantillasJson from "@/data/plantillas.json";
import { armarDocumento, crearCatalogo, type Campo, type Plantilla, type Valores } from "@/domain/plantillas";
import type { RutaPublica } from "@/domain/respuesta-publica";
import { TIPOS_SITIO, type TipoSitio } from "@/domain/tipos-sitio";
import "@/app/imprimir-borrador.css";
import { claseBoton } from "./boton";
import { Pictograma } from "./Pictograma";
import { registrarAlSalir } from "./salir";
import { nombreArchivo, TEXTOS_REDACTOR as T, textoParaDescargar } from "./textos-redactor";

const catalogo = crearCatalogo(plantillasJson);
if (!catalogo.ok) throw new Error(`plantillas.json no es válido: ${catalogo.errores.join("; ")}`);
const PLANTILLAS: readonly Plantilla[] = catalogo.plantillas;

const DONDE_AYUDAN: readonly TipoSitio[] = ["consultorio_juridico", "casa_justicia", "personeria"];
const CLASE_CAMPO = "mt-1 block min-h-12 w-full rounded-md border-2 border-input bg-background px-3 py-2";

function CampoFormulario({
  campo,
  valor,
  invalido,
  alCambiar,
}: {
  readonly campo: Campo;
  readonly valor: string;
  readonly invalido: boolean;
  readonly alCambiar: (valor: string) => void;
}) {
  const id = useId();
  const comun = {
    id,
    value: valor,
    autoComplete: "off",
    required: campo.obligatorio,
    "aria-describedby": `${id}-ayuda`,
    "aria-invalid": invalido || undefined,
    className: CLASE_CAMPO,
  } as const;
  return (
    <div>
      <label htmlFor={id} className="font-bold">
        {campo.etiqueta}
        {!campo.obligatorio && <span className="font-normal text-suave"> {T.opcional}</span>}
      </label>
      <p id={`${id}-ayuda`} className="text-suave">
        {campo.ayuda}
      </p>
      {campo.tipo === "texto_largo" ? (
        <textarea {...comun} rows={4} onChange={(e) => alCambiar(e.target.value)} />
      ) : (
        <input {...comun} type={campo.tipo === "fecha" ? "date" : "text"} onChange={(e) => alCambiar(e.target.value)} />
      )}
    </div>
  );
}

function Formulario({ plantilla }: { readonly plantilla: Plantilla }) {
  const [valores, setValores] = useState<Valores>({});
  const [faltan, setFaltan] = useState<readonly string[]>([]);
  const [borrador, setBorrador] = useState<string | null>(null);
  const [entiendo, setEntiendo] = useState(false);
  const [aviso, setAviso] = useState("");

  // Salir rápido borra lo escrito y el borrador (R6); `onSalir` lo desmonta todo.
  useEffect(
    () =>
      registrarAlSalir(() => {
        setValores({});
        setFaltan([]);
        setBorrador(null);
        setEntiendo(false);
        setAviso("");
      }),
    [],
  );

  const cambiar = (id: string, valor: string) => {
    setValores((v) => ({ ...v, [id]: valor }));
    setBorrador(null);
    setEntiendo(false);
    setAviso("");
  };

  const armar = (e: React.FormEvent) => {
    e.preventDefault();
    const r = armarDocumento(plantilla, valores);
    setEntiendo(false);
    setAviso("");
    if (r.ok) {
      setFaltan([]);
      setBorrador(r.texto);
    } else {
      setFaltan(r.faltan);
      setBorrador(null);
    }
  };

  const copiar = async () => {
    if (borrador === null) return;
    try {
      await navigator.clipboard.writeText(borrador);
      setAviso(T.copiado);
    } catch {
      setAviso(T.noCopio);
    }
  };

  const descargar = () => {
    if (borrador === null) return;
    const url = URL.createObjectURL(new Blob([textoParaDescargar(borrador)], { type: "text/plain;charset=utf-8" }));
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = nombreArchivo();
    enlace.click();
    // Algunos navegadores móviles cancelan la descarga si se revoca en el mismo instante.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const etiquetasFaltan = plantilla.campos.filter((c) => faltan.includes(c.id)).map((c) => c.etiqueta);

  return (
    <>
      <form onSubmit={armar} noValidate className="mt-4 flex flex-col gap-4">
        {plantilla.campos.map((c) => (
          <CampoFormulario
            key={c.id}
            campo={c}
            valor={valores[c.id] ?? ""}
            invalido={faltan.includes(c.id)}
            alCambiar={(v) => cambiar(c.id, v)}
          />
        ))}
        {etiquetasFaltan.length > 0 && (
          <p role="alert" className="rounded-md border-2 border-destructive p-3 font-bold">
            {T.faltan} {etiquetasFaltan.join(", ")}.
          </p>
        )}
        <button type="submit" className={claseBoton()}>
          {T.armar}
        </button>
      </form>

      {borrador !== null && (
        <section aria-labelledby="borrador-titulo" className="mt-6">
          <h4 id="borrador-titulo" className="font-extrabold">
            {T.tituloBorrador}
          </h4>
          <pre
            data-testid="borrador"
            className="mt-2 max-h-96 overflow-auto rounded-md border-2 border-tinta p-3 font-sans whitespace-pre-wrap"
          >
            {borrador}
          </pre>
          <label className="mt-4 flex min-h-12 cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              className="mt-1 size-6 shrink-0 accent-primary"
              checked={entiendo}
              onChange={(e) => setEntiendo(e.target.checked)}
            />
            <span>{T.entiendo}</span>
          </label>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <button type="button" disabled={!entiendo} onClick={() => void copiar()} className={claseBoton({ variante: "contorno" })}>
              {T.copiar}
            </button>
            <button type="button" disabled={!entiendo} onClick={descargar} className={claseBoton({ variante: "contorno" })}>
              {T.descargar}
            </button>
            <button type="button" disabled={!entiendo} onClick={() => window.print()} className={claseBoton({ variante: "contorno" })}>
              {T.imprimir}
            </button>
          </div>
          <p role="status" className="mt-2 font-bold">
            {aviso}
          </p>
          <div aria-hidden="true" data-testid="impresion" className="borrador-impresion hidden print:block">
            <p className="hoja-aviso text-2xl font-bold">{T.hojaAviso}</p>
            <div className="whitespace-pre-wrap">{borrador}</div>
          </div>
        </section>
      )}
    </>
  );
}

/** Borrador del documento que sugiere la ruta. Se arma en el teléfono: sin IA y sin enviar nada (R6). */
export function Redactor({ ruta }: { readonly ruta: RutaPublica }) {
  const [abierto, setAbierto] = useState(false);
  const plantilla = useMemo(() => PLANTILLAS.find((p) => p.id === ruta.plantilla), [ruta.plantilla]);
  const idPanel = useId();

  useEffect(() => registrarAlSalir(() => setAbierto(false)), []);

  if (!plantilla) return null;

  return (
    <section aria-label={plantilla.titulo} className="mt-5 rounded-md border-2 border-tinta p-4">
      <h2 className="flex items-center gap-3 font-extrabold">
        <Pictograma nombre="lleva" />
        {plantilla.titulo}
      </h2>
      <p className="mt-2">{plantilla.para_que}</p>
      {!plantilla.validada && <p className="mt-2 inline-block rounded-md border-2 border-tinta px-3 py-1 font-bold">{T.enRevision}</p>}
      <button
        type="button"
        aria-expanded={abierto}
        aria-controls={idPanel}
        onClick={() => setAbierto((a) => !a)}
        className={claseBoton({ variante: "principal", extra: "mt-4" })}
      >
        {abierto ? T.cerrar : T.abrir}
      </button>
      <div id={idPanel} hidden={!abierto}>
        {abierto && (
          <>
            <p role="note" className="mt-4 rounded-md border-2 border-tinta p-3 font-bold">
              {T.aviso}
            </p>
            <div className="mt-3">
              <h3 className="font-bold">{T.dondeAyudan}</h3>
              <ul className="flex flex-col">
                {DONDE_AYUDAN.map((t) => (
                  <li key={t}>
                    <a
                      href={`https://www.google.com/maps/search/${encodeURIComponent(TIPOS_SITIO[t].busqueda)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={claseBoton({ variante: "enlace", alinear: "inicio" })}
                    >
                      {TIPOS_SITIO[t].nombre}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <p className="mt-3 text-suave">{T.privacidad}</p>
            <Formulario plantilla={plantilla} />
          </>
        )}
      </div>
    </section>
  );
}
