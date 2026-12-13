import { Pictograma, type NombrePictograma } from "./Pictograma";

interface RotuloProps {
  readonly pictograma: NombrePictograma;
  readonly children: React.ReactNode;
}

/** Firma de la cartilla: una imagen y una palabra encabezan cada segmento. */
export function Rotulo({ pictograma, children }: RotuloProps) {
  return (
    <h2 className="flex items-center gap-3 font-extrabold">
      <Pictograma nombre={pictograma} />
      {children}
    </h2>
  );
}

/** El resaltador amarillo: una sola palabra clave por pantalla. */
export function Resaltado({ children }: { readonly children: React.ReactNode }) {
  return <mark className="resaltado">{children}</mark>;
}
