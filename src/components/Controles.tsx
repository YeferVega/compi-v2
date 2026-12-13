import { Pictograma } from "@/components/cartilla/Pictograma";

export function IconoMicrofono({ clase = "h-7 w-7" }: { clase?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={clase} fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" strokeLinecap="round" />
    </svg>
  );
}

export function MensajeError({ children }: { children: string }) {
  return (
    <p role="alert" className="flex items-start gap-2.5 rounded-md border-2 border-input p-4 font-bold">
      <Pictograma nombre="antes" tamano={24} className="mt-0.5" />
      {children}
    </p>
  );
}

export function ListaChevron({ items }: { items: ReadonlyArray<string> }) {
  return (
    <ul className="mt-3 space-y-2">
      {items.map((item) => (
        <li key={item} className="flex gap-3">
          <span aria-hidden="true" className="font-bold text-enlace">
            &gt;
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
