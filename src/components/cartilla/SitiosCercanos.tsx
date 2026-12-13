"use client";

import { useEffect, useId, useRef, useState } from "react";
import { MensajeError } from "@/components/Controles";
import {
  TIPOS_CON_DATOS,
  enlaceBuscar,
  enlaceComoLlegar,
  enlaceTelefono,
  enlaceWaze,
  listaDeLugares,
  lugarAproximado,
  sitiosCercanos,
  textoDistancia,
  type DatosSitios,
  type Lugar,
  type Punto,
  type SitioCercano,
} from "@/domain/sitios";
import { TIPOS_SITIO, type TipoSitio } from "@/domain/tipos-sitio";
import { claseBoton } from "./boton";
import { Pictograma } from "./Pictograma";
import { registrarAlSalir } from "./salir";

/** Sedes que se ven de entrada; las demás quedan en "Ver más". */
const VISIBLES = 3;
/** Si el teléfono no responde en este tiempo, se ofrece elegir el municipio. */
const ESPERA_UBICACION_MS = 10_000;
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

const ERROR_CARGA = "No pudimos cargar las sedes. Revise su internet e intente de nuevo.";

let cargando: Promise<DatosSitios> | null = null;

/** El archivo completo se descarga una vez; la cercanía se calcula aquí, en el teléfono (R6). */
function cargarSitios(): Promise<DatosSitios> {
  cargando ??= fetch("/datos/sitios.json").then(async (r) => {
    if (!r.ok) throw new Error(`sitios ${r.status}`);
    const datos: unknown = await r.json();
    // Forma mínima: un archivo dañado muestra el aviso de error en vez de romper la pantalla.
    const d = datos as Partial<DatosSitios> | null;
    if (!d || typeof d.actualizado !== "string" || !Array.isArray(d.sitios)) throw new Error("sitios dañados");
    return d as DatosSitios;
  });
  cargando.catch(() => (cargando = null)); // permite reintentar
  return cargando;
}

/** Solo para pruebas: olvida el archivo ya descargado. */
export function olvidarSitiosCargados(): void {
  cargando = null;
}

function pedirUbicacion(): Promise<Punto> {
  return new Promise((resolver, rechazar) => {
    if (!("geolocation" in navigator)) return rechazar(new Error("fallo"));
    // Reloj propio: algunos navegadores nunca llaman de vuelta si la persona no contesta.
    const reloj = setTimeout(() => rechazar(new Error("fallo")), ESPERA_UBICACION_MS + 500);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        clearTimeout(reloj);
        resolver({ lat: p.coords.latitude, lng: p.coords.longitude });
      },
      (e) => {
        clearTimeout(reloj);
        rechazar(new Error(e.code === e.PERMISSION_DENIED ? "denegado" : "fallo"));
      },
      // Posición fresca: no se usa una ubicación vieja guardada por el navegador.
      { enableHighAccuracy: false, timeout: ESPERA_UBICACION_MS, maximumAge: 0 },
    );
  });
}

/** '2026-12-12' -> '12 de diciembre de 2026', sin depender de la zona horaria. */
function fechaLarga(iso: string): string {
  const [a, m, d] = iso.split("-").map(Number);
  return a && m && d ? `${d} de ${MESES[m - 1]} de ${a}` : iso;
}

const ENLACE_CHICO = claseBoton({ variante: "contorno", tamano: "chip", ancho: "auto", hueco: 2, extra: "px-4" });

function TarjetaSitio({ sitio }: { readonly sitio: SitioCercano }) {
  const tel = sitio.telefono ? enlaceTelefono(sitio.telefono) : null;
  return (
    <li className="rounded-md border-2 border-input p-4">
      <h4 className="font-extrabold">{sitio.nombre}</h4>
      {sitio.km !== undefined && <p className="font-bold text-primary">{textoDistancia(sitio.km)} en línea recta</p>}
      {sitio.direccion && <p>{sitio.direccion}</p>}
      {sitio.horario && <p className="text-suave">Horario: {sitio.horario}</p>}
      {sitio.telefono && (
        <p>
          Teléfono:{" "}
          {tel ? (
            <a href={tel} className="font-bold text-primary underline underline-offset-4">
              {sitio.telefono}
            </a>
          ) : (
            sitio.telefono
          )}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <a href={enlaceComoLlegar(sitio)} target="_blank" rel="noopener noreferrer" className={ENLACE_CHICO}>
          <Pictograma nombre="ubicacion" tamano={20} />
          Cómo llegar<span className="sr-only"> a {sitio.nombre} (Google Maps)</span>
        </a>
        <a href={enlaceWaze(sitio)} target="_blank" rel="noopener noreferrer" className={ENLACE_CHICO}>
          Waze<span className="sr-only">: ir a {sitio.nombre}</span>
        </a>
      </div>
    </li>
  );
}

function ListaTipo({
  tipo,
  datos,
  lugar,
  punto,
}: {
  readonly tipo: TipoSitio;
  readonly datos: DatosSitios;
  readonly lugar: Lugar | null;
  readonly punto: Punto | null;
}) {
  const info = TIPOS_SITIO[tipo];
  const buscar = (
    <a
      href={enlaceBuscar(tipo, lugar)}
      target="_blank"
      rel="noopener noreferrer"
      className={claseBoton({ variante: "enlace", alinear: "inicio" })}
    >
      Buscar {info.plural} en Google Maps
    </a>
  );
  if (!TIPOS_CON_DATOS.includes(tipo)) {
    return (
      <div>
        <h3 className="font-extrabold">{info.nombre}</h3>
        {buscar}
      </div>
    );
  }
  const sitios = sitiosCercanos(datos, tipo, lugar, punto);
  if (sitios.length === 0) {
    return (
      <div>
        <h3 className="font-extrabold">{info.nombre}</h3>
        <p className="mt-1">
          No tenemos {info.plural} registradas {lugar ? `en ${lugar.municipio}` : "cerca"}.
        </p>
        {buscar}
      </div>
    );
  }
  return (
    <div>
      <h3 className="font-extrabold">{info.nombre}</h3>
      <ul className="mt-2 grid grid-cols-1 gap-3 lg:grid-cols-2">
        {sitios.slice(0, VISIBLES).map((s, i) => (
          <TarjetaSitio key={`${i}|${s.nombre}|${s.direccion ?? ""}`} sitio={s} />
        ))}
      </ul>
      {sitios.length > VISIBLES && (
        <details className="mt-3">
          <summary className={claseBoton({ variante: "enlace", alinear: "inicio", extra: "cursor-pointer" })}>
            Ver {sitios.length - VISIBLES} más
          </summary>
          <ul className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
            {sitios.slice(VISIBLES).map((s, i) => (
              <TarjetaSitio key={`${i + VISIBLES}|${s.nombre}|${s.direccion ?? ""}`} sitio={s} />
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

const ESTILO_SELECT = "min-h-14 w-full rounded-md border-2 border-input bg-background px-3 font-bold";

/** Dos listas dependientes: primero el departamento, luego sus municipios. */
function ElegirLugar({
  datos,
  lugar,
  onElegir,
}: {
  readonly datos: DatosSitios;
  readonly lugar: Lugar | null;
  readonly onElegir: (l: Lugar) => void;
}) {
  const id = useId();
  const lugares = listaDeLugares(datos);
  const [departamento, setDepartamento] = useState(lugar?.departamento ?? "");
  const municipios = lugares.get(departamento) ?? [];
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-dep`} className="font-bold">
          Departamento
        </label>
        <select id={`${id}-dep`} value={departamento} onChange={(e) => setDepartamento(e.target.value)} className={ESTILO_SELECT}>
          <option value="">Elija un departamento</option>
          {[...lugares.keys()].map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
      </div>
      {departamento && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-mun`} className="font-bold">
            Municipio
          </label>
          <select
            id={`${id}-mun`}
            value={lugar?.departamento === departamento ? lugar.municipio : ""}
            onChange={(e) => e.target.value && onElegir({ departamento, municipio: e.target.value })}
            className={ESTILO_SELECT}
          >
            <option value="">Elija un municipio</option>
            {municipios.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}

type Estado = "inicio" | "buscando" | "listo";

/**
 * "¿Dónde queda?": sedes cercanas de la entidad y enlaces a Google Maps o Waze.
 * La ubicación se pide solo al tocar el botón, no sale del teléfono y no se guarda (R6).
 */
export function SitiosCercanos({ tipos }: { readonly tipos: ReadonlyArray<TipoSitio> }) {
  const titulo = useId();
  const [estado, setEstado] = useState<Estado>("inicio");
  const [datos, setDatos] = useState<DatosSitios | null>(null);
  const [punto, setPunto] = useState<Punto | null>(null);
  const [lugar, setLugar] = useState<Lugar | null>(null);
  const [elegir, setElegir] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resultados = useRef<HTMLDivElement>(null);
  const [busquedas, setBusquedas] = useState(0);

  useEffect(() => {
    if (busquedas) resultados.current?.focus();
  }, [busquedas]);

  // Salir rápido borra la ubicación y el municipio elegido.
  useEffect(
    () =>
      registrarAlSalir(() => {
        setPunto(null);
        setLugar(null);
        setDatos(null);
        setElegir(false);
        setError(null);
        setEstado("inicio");
      }),
    [],
  );

  if (tipos.length === 0) return null;

  async function usarUbicacion() {
    setEstado("buscando");
    setError(null);
    const [d, p] = await Promise.allSettled([cargarSitios(), pedirUbicacion()]);
    if (d.status === "rejected") {
      setError(ERROR_CARGA);
      setEstado("inicio");
      return;
    }
    setDatos(d.value);
    if (p.status === "rejected") {
      setError(
        p.reason instanceof Error && p.reason.message === "denegado"
          ? "No tenemos permiso para usar su ubicación. Elija su departamento y municipio."
          : "No pudimos saber dónde está. Elija su departamento y municipio.",
      );
      setPunto(null);
      setElegir(true);
    } else {
      setPunto(p.value);
      setLugar(lugarAproximado(d.value, p.value));
      setElegir(false);
    }
    setEstado("listo");
    setBusquedas((n) => n + 1);
  }

  async function elegirMunicipio() {
    setError(null);
    try {
      setDatos(await cargarSitios());
      setElegir(true);
      setEstado("listo");
    } catch {
      setError(ERROR_CARGA);
    }
  }

  return (
    <section aria-labelledby={titulo} className="mt-5 rounded-md border-2 border-tinta p-4">
      <h2 id={titulo} className="flex items-center gap-3 font-extrabold">
        <Pictograma nombre="ubicacion" />
        ¿Dónde queda?
      </h2>
      <p className="mt-2">Busque la sede más cercana y ábrala en Google Maps o Waze.</p>
      <p className="mt-1 text-suave">Su ubicación no sale de su teléfono y no la guardamos.</p>

      {estado !== "listo" && (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={usarUbicacion}
            disabled={estado === "buscando"}
            className={claseBoton({ tamano: "secundario", hueco: 2, extra: "justify-center" })}
          >
            <Pictograma nombre="ubicacion" tamano={24} />
            {estado === "buscando" ? "Buscando…" : "Usar mi ubicación"}
          </button>
          <button
            type="button"
            onClick={elegirMunicipio}
            className={claseBoton({ variante: "contorno", tamano: "secundario", extra: "justify-center text-center" })}
          >
            Elegir departamento y municipio
          </button>
        </div>
      )}

      {error && (
        <div className="mt-4">
          <MensajeError>{error}</MensajeError>
        </div>
      )}

      {estado === "listo" && datos && (
        <div ref={resultados} tabIndex={-1} className="mt-4 flex flex-col gap-5 outline-none">
          {lugar && !elegir && (
            <div className="flex flex-wrap items-center gap-x-3">
              <p>
                Municipio: <strong>{lugar.municipio}</strong>
              </p>
              <button type="button" onClick={() => setElegir(true)} className={claseBoton({ variante: "enlace", alinear: "inicio" })}>
                Cambiar municipio
              </button>
            </div>
          )}
          {punto && !lugar && !elegir && (
            <div>
              <p>No tenemos sedes registradas cerca de usted.</p>
              <button type="button" onClick={() => setElegir(true)} className={claseBoton({ variante: "enlace", alinear: "inicio" })}>
                Elegir otro municipio
              </button>
            </div>
          )}
          {elegir && (
            <ElegirLugar
              datos={datos}
              lugar={lugar}
              onElegir={(l) => {
                setLugar(l);
                setPunto(null); // con el municipio elegido, la distancia ya no aplica
                setElegir(false);
                setError(null);
                setBusquedas((n) => n + 1);
              }}
            />
          )}

          {(lugar || punto) &&
            !elegir &&
            tipos.map((t) => <ListaTipo key={t} tipo={t} datos={datos} lugar={lugar} punto={punto} />)}

          <p className="text-suave">
            Fuente: directorios de comisarías de familia y casas de justicia en datos.gov.co, consultados el{" "}
            {fechaLarga(datos.actualizado)}. Llame antes de ir para confirmar el horario.
          </p>
        </div>
      )}
    </section>
  );
}
