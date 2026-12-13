import { Pictograma, type NombrePictograma } from "./Pictograma";

interface DesplegableProps {
  readonly titulo: string;
  readonly pictograma: NombrePictograma;
  readonly abierto?: boolean;
  readonly children: React.ReactNode;
}

/** Divulgación progresiva con <details> nativo: teclado y lector de pantalla sin JavaScript. */
export function Desplegable({ titulo, pictograma, abierto = false, children }: DesplegableProps) {
  return (
    <details className="group border-t-2 border-tinta [&_summary::-webkit-details-marker]:hidden" open={abierto}>
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 py-3 font-extrabold">
        <Pictograma nombre={pictograma} />
        <span className="flex-1">{titulo}</span>
        <Pictograma nombre="mas" tamano={24} className="transition-transform duration-200 group-open:rotate-45" />
      </summary>
      <div className="pb-5">{children}</div>
    </details>
  );
}
