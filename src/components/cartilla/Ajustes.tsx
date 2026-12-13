"use client";

import { useRef } from "react";
import { useLectorPagina } from "@/components/useVoz";
import { claseBoton } from "./boton";
import { CONTRASTES, INICIALES, TEMAS, type Lectura } from "./lectura";
import { Pictograma } from "./Pictograma";

export { INICIALES };

interface Props {
  readonly lectura: Lectura;
  readonly cambiar: (valor: Lectura) => void;
}

/** Abre el panel como diálogo modal; sin `<dialog>` se muestra como un bloque normal. */
function abrir(panel: HTMLDialogElement | null) {
  if (!panel) return;
  if (typeof panel.showModal === "function") panel.showModal();
  else panel.setAttribute("open", "");
}
function cerrar(panel: HTMLDialogElement | null) {
  if (!panel) return;
  if (typeof panel.close === "function") panel.close();
  else panel.removeAttribute("open");
}

/** Panel de accesibilidad. Las preferencias viven solo en memoria: no se guarda nada en el teléfono (R6). */
export function Ajustes({ lectura, cambiar }: Props) {
  const panel = useRef<HTMLDialogElement>(null);
  const botonCerrar = useRef<HTMLButtonElement>(null);
  const lector = useLectorPagina();

  return (
    <>
      <button
        type="button"
        aria-label="Ajustes de accesibilidad"
        title="Ajustes de accesibilidad"
        aria-haspopup="dialog"
        onClick={() => {
          abrir(panel.current);
          botonCerrar.current?.focus({ preventScroll: true });
        }}
        className="engranaje grid size-[min(3.5rem,64px)] min-h-12 min-w-12 place-items-center rounded-full border-2 border-primary text-primary hover:bg-accent/40"
      >
        <Pictograma nombre="ajustes" tamano={30} />
      </button>
      <dialog ref={panel} aria-labelledby="titulo-ajustes" className="ajustes">
        <div className="sticky top-0 z-10 bg-papel">
          <div className="flex items-center justify-between gap-2 border-b-2 border-renglon px-5 py-3">
            <h2 id="titulo-ajustes" className="text-titulo font-extrabold">
              Accesibilidad
            </h2>
            <button
              ref={botonCerrar}
              type="button"
              aria-label="Cerrar ajustes"
              onClick={() => cerrar(panel.current)}
              className="grid size-12 min-h-12 shrink-0 place-items-center rounded-full hover:bg-accent/40"
            >
              <Pictograma nombre="no" />
            </button>
          </div>
        </div>
        <div className="grid gap-5 p-5">
          <fieldset>
            <legend className="mb-2 font-bold">Tema</legend>
            <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-3">
              {TEMAS.map((tema) => (
                <label
                  key={tema}
                  className="flex min-h-14 cursor-pointer flex-wrap items-center justify-center gap-2 rounded-md border-2 border-tinta p-1 has-checked:border-primary has-checked:bg-accent/40"
                >
                  <input
                    type="radio"
                    name="tema"
                    className="size-5"
                    checked={lectura.tema === tema}
                    onChange={() => cambiar({ ...lectura, tema })}
                  />
                  {tema}
                </label>
              ))}
            </div>
          </fieldset>
          {(["letra", "brillo"] as const).map((clave) => (
            <div key={clave}>
              <div className="flex flex-wrap justify-between gap-x-2">
                <label htmlFor={clave} className="font-bold">
                  {clave === "letra" ? "Tamaño de letra" : "Brillo de la página"}
                </label>
                <span aria-hidden="true" className="font-bold tabular-nums text-primary">
                  {lectura[clave]} %
                </span>
              </div>
              <input
                id={clave}
                type="range"
                className="block h-12 w-full cursor-pointer"
                min={clave === "letra" ? 100 : 70}
                max={clave === "letra" ? 160 : 100}
                step={5}
                value={lectura[clave]}
                aria-valuetext={`${lectura[clave]} %`}
                onChange={(e) => cambiar({ ...lectura, [clave]: e.target.valueAsNumber })}
              />
            </div>
          ))}
          <p role="status" className="sr-only">
            Letra al {lectura.letra} %
          </p>
          <fieldset>
            <legend className="mb-2 font-bold">Alto contraste</legend>
            <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
              {CONTRASTES.map((c) => (
                <label
                  key={c.valor}
                  data-paleta={c.valor}
                  className="flex min-h-14 cursor-pointer items-center gap-2 rounded-md border-2 border-tinta px-3 py-1 has-checked:border-primary has-checked:bg-accent/40"
                >
                  <input
                    type="radio"
                    name="contraste"
                    className="size-5 shrink-0"
                    checked={lectura.contraste === c.valor}
                    onChange={() => cambiar({ ...lectura, contraste: c.valor })}
                  />
                  <span className="muestra-paleta" aria-hidden="true">
                    Aa
                  </span>
                  {c.nombre}
                </label>
              ))}
            </div>
          </fieldset>
          {lector.disponible && (
            <div className="flex flex-wrap gap-2">
              {/* Un solo botón que cambia de nombre, para no perder el foco. */}
              <button
                type="button"
                className={claseBoton({ variante: "contorno", tamano: "secundario", ancho: "auto", hueco: 2 })}
                onClick={() => {
                  if (lector.estado === "parado") {
                    cerrar(panel.current);
                    lector.iniciar();
                  } else if (lector.estado === "leyendo") lector.pausar();
                  else lector.continuar();
                }}
              >
                <Pictograma nombre="escuchar" tamano={24} />
                {lector.estado === "parado" ? "Escuchar la página" : lector.estado === "leyendo" ? "Pausar" : "Seguir"}
              </button>
              {lector.estado !== "parado" && (
                <button
                  type="button"
                  onClick={lector.parar}
                  className={claseBoton({ variante: "contorno", tamano: "secundario", ancho: "auto" })}
                >
                  Parar
                </button>
              )}
            </div>
          )}
          <div className="grid gap-1">
            <button type="button" className={claseBoton()} onClick={() => cerrar(panel.current)}>
              Listo
            </button>
            <button type="button" className={claseBoton({ variante: "enlace" })} onClick={() => cambiar(INICIALES)}>
              Restablecer ajustes
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
