import { Pictograma } from "@/components/cartilla/Pictograma";

export function MensajeError({ children }: { children: string }) {
  return (
    <p role="alert" className="flex items-start gap-2.5 rounded-md border-2 border-input p-4 font-bold">
      <Pictograma nombre="antes" tamano={24} className="mt-0.5" />
      {children}
    </p>
  );
}
