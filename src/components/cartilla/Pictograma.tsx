/** Pictogramas de trazo grueso: una imagen por palabra, como en la cartilla. */
const TRAZOS = {
  ajustes: <>
    <path d="M11.5 2h5l.8 3.2 2 .9 2.9-1.6 3.1 4-2 2.6.6 2.1 2.1 1.3-1 4.7-3.2.2-1.5 1.8.3 3.1-4.5 1.7-2.1-2.5-2.1 2.5-4.5-1.7.3-3.1-1.5-1.8-3.2-.2-1-4.7 2.1-1.3.6-2.1-2-2.6 3.1-4 2.9 1.6 2-.9z" />
    <circle cx="14" cy="14" r="4" />
  </>,
  puerta: <><rect x="7" y="3" width="14" height="22" rx="1" /><circle cx="17" cy="14.5" r="1.4" fill="currentColor" /></>,
  plata: <><rect x="3" y="8" width="22" height="13" rx="2" /><circle cx="14" cy="14.5" r="3" /></>,
  casa: <><path d="M4 13 14 5l10 8v11H4z" /><path d="M11 24v-6h6v6" /></>,
  familia: <><circle cx="10" cy="8" r="3.5" /><circle cx="19" cy="12" r="2.5" /><path d="M4 24c0-5 3-8 6-8s6 3 6 8M15 24c0-3 2-5 4-5s4 2 4 5" /></>,
  ruido: <><path d="M3 11v6h4l9 6V5l-9 6z" /><path d="M20 9l4-3M21 14h4M20 19l4 3" /></>,
  ayuda: <><path d="M14 24s-9-5.5-9-12a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6.5-9 12-9 12z" /></>,
  antes: <><path d="M14 4 25 23H3z" /><path d="M14 11v6" /><circle cx="14" cy="20" r="1" fill="currentColor" /></>,
  lleva: <><rect x="5" y="9" width="18" height="14" rx="2" /><path d="M10 9V6h8v3M5 14h18" /></>,
  porque: <><circle cx="14" cy="14" r="10" /><path d="M11 11a3 3 0 1 1 4 2.8c-.7.4-1 1-1 1.7V17" /><circle cx="14" cy="20.5" r="1" fill="currentColor" /></>,
  persona: <><circle cx="14" cy="9" r="4" /><path d="M6 24c0-5 3.5-8 8-8s8 3 8 8" /></>,
  telefono: <><path d="M8 4h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A18 18 0 0 1 6 6a2 2 0 0 1 2-2z" /></>,
  si: <><path d="m6 14 5 5 11-11" /></>,
  no: <><path d="M7 7l14 14M21 7 7 21" /></>,
  nose: <><circle cx="14" cy="14" r="10" /><path d="M9 14h10" /></>,
  compartir: <><path d="M5 23l2-5a9 9 0 1 1 3.5 3.5z" /></>,
  microfono: <><rect x="10" y="3" width="8" height="13" rx="4" /><path d="M6 12a8 8 0 0 0 16 0M14 20v4" /></>,
  lapiz: <><path d="M5 23l1.5-5.5L19 5l4 4L10.5 21.5z" /><path d="M16 8l4 4" /></>,
  comisaria: <><path d="M3 11h22L14 4z" /><path d="M6 11v10M11 11v10M17 11v10M22 11v10M3 24h22" /></>,
  candado: <><rect x="6" y="12" width="16" height="12" rx="2" /><path d="M10 12V9a4 4 0 0 1 8 0v3" /><path d="M14 17v3" /></>,
  borrar: <><path d="M5 8h18M11 8V5h6v3M8 8l1 16h10l1-16" /><path d="M12 12v8M16 12v8" /></>,
  ninguna: <><circle cx="7" cy="14" r="1.6" fill="currentColor" /><circle cx="14" cy="14" r="1.6" fill="currentColor" /><circle cx="21" cy="14" r="1.6" fill="currentColor" /></>,
  derecha: <><path d="M5 14h17M16 8l6 6-6 6" /></>,
  izquierda: <><path d="M23 14H6M12 8l-6 6 6 6" /></>,
  mas: <><path d="M14 6v16M6 14h16" /></>,
  ubicacion: <><path d="M14 25s-8-7-8-13a8 8 0 0 1 16 0c0 6-8 13-8 13z" /><circle cx="14" cy="12" r="3" /></>,
  imprimir: <><path d="M8 11V4h12v7" /><rect x="4" y="11" width="20" height="9" rx="2" /><path d="M8 17h12v7H8z" /></>,
  copiar: <><rect x="10" y="10" width="13" height="14" rx="2" /><path d="M6 18V6a2 2 0 0 1 2-2h10" /></>,
  qr: <><rect x="4" y="4" width="8" height="8" /><rect x="16" y="4" width="8" height="8" /><rect x="4" y="16" width="8" height="8" /><path d="M16 16h3v3M24 16v8h-8M20 21v3" /></>,
  enviar: <><path d="M14 17V4M9 9l5-5 5 5" /><path d="M8 13H6v11h16V13h-2" /></>,
  escuchar: <><path d="M5 11v6h4l6 5V6l-6 5z" /><path d="M19 10c2 2 2 6 0 8M22 7c4 4 4 10 0 14" /></>,
} as const;

export type NombrePictograma = keyof typeof TRAZOS;

/** Solo para pruebas de forma (p. ej. que el ruido sea una bocina y no notas musicales). */
export const TRAZOS_PICTOGRAMA = TRAZOS;

const VIEWBOX = 28;
const TRAZO_PX = 2.4;

interface PictogramaProps {
  readonly nombre: NombrePictograma;
  readonly tamano?: number;
  readonly className?: string;
}

export function Pictograma({ nombre, tamano = 28, className }: PictogramaProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-pictograma={nombre}
      width={tamano}
      height={tamano}
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      // Trazo constante en pantalla (~2,4px) a cualquier tamaño: el viewBox es de 28 unidades.
      strokeWidth={(TRAZO_PX * VIEWBOX) / tamano}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className ?? ""}`}
    >
      {TRAZOS[nombre]}
    </svg>
  );
}
