import { Pictograma } from "./Pictograma";

interface PorQueCaminoProps {
  /** Frases fijas de la ruta (rutas.json). Nunca vienen de la IA (R1). */
  readonly explicacion: ReadonlyArray<string>;
  readonly extra?: string;
}

/**
 * "¿Por qué este camino?": resumen pedagógico de la ruta. <details> nativo: se abre con
 * teclado y lector de pantalla sin JavaScript, y queda cerrado para no alargar la pantalla.
 */
export function PorQueCamino({ explicacion, extra = "mt-4" }: PorQueCaminoProps) {
  if (explicacion.length === 0) return null;
  return (
    <details
      className={`group rounded-md border-2 border-primary bg-background [&_summary::-webkit-details-marker]:hidden ${extra}`}
    >
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 font-extrabold text-primary">
        <Pictograma nombre="porque" />
        <span className="flex-1">¿Por qué este camino?</span>
        <Pictograma nombre="mas" tamano={24} className="transition-transform duration-200 group-open:rotate-45" />
      </summary>
      <ul className="flex flex-col gap-3 px-4 pb-4">
        {explicacion.map((frase) => (
          <li key={frase} className="flex gap-2">
            <span aria-hidden="true" className="font-extrabold text-primary">
              ·
            </span>
            <span>{frase}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
