/**
 * Clases de los botones y enlaces de Cartilla (mismas cadenas que `ui/button.tsx` de la referencia).
 * Sin `tailwind-merge`: cada propiedad que cambia entre variantes (ancho, relleno, peso, hueco, alineación)
 * se elige aquí con una sola opción, nunca con una clase que sobrescriba a otra.
 */
export type Variante = "principal" | "contorno" | "enlace" | "opcion" | "emergencia" | "franja";
export type Tamano = "principal" | "secundario" | "opcion" | "chip" | "enlace" | "emergencia" | "franja";

const BASE =
  "cb inline-flex items-center rounded-md transition-[color,background-color,border-color] duration-150 disabled:pointer-events-none disabled:opacity-70 [&_svg]:shrink-0";

const VARIANTES: Readonly<Record<Variante, string>> = {
  principal: "cb-principal bg-primary text-primary-foreground hover:bg-cobalto-hondo font-extrabold px-5",
  contorno: "border-2 border-input bg-background text-foreground hover:bg-accent/40 font-extrabold px-5",
  enlace: "cb-enlace text-primary underline decoration-2 underline-offset-4 hover:text-cobalto-hondo font-bold",
  opcion:
    "border-2 border-input bg-background px-4 text-left leading-tight text-foreground hover:bg-accent/40 active:bg-accent/70 font-bold",
  emergencia: "bg-destructive px-5 text-white hover:bg-alerta-hondo font-extrabold",
  franja: "border-2 border-white px-3.5 text-white hover:bg-white hover:text-primary font-extrabold",
};

const TAMANOS: Readonly<Record<Tamano, string>> = {
  principal: "min-h-[60px]",
  secundario: "min-h-14",
  opcion: "min-h-16 py-3",
  chip: "min-h-14 py-2",
  enlace: "min-h-12",
  emergencia: "min-h-[72px] py-4",
  franja: "min-h-12",
};

const ANCHOS = { completo: "w-full", auto: "w-auto" } as const;
const ALINEAR = { centro: "justify-center", inicio: "justify-start" } as const;
const HUECOS = { 2: "gap-2", 3: "gap-3", 4: "gap-4" } as const;

export interface OpcionesBoton {
  readonly variante?: Variante;
  readonly tamano?: Tamano;
  readonly ancho?: keyof typeof ANCHOS;
  readonly alinear?: keyof typeof ALINEAR;
  readonly hueco?: keyof typeof HUECOS;
  /** Solo para posición (márgenes, `absolute`): nunca para ancho, relleno, peso, hueco ni alineación. */
  readonly extra?: string;
}

/** Valores por defecto de cada variante, como en la referencia. */
const POR_DEFECTO: Readonly<Record<Variante, Required<Pick<OpcionesBoton, "tamano" | "ancho" | "alinear">>>> = {
  principal: { tamano: "principal", ancho: "completo", alinear: "centro" },
  contorno: { tamano: "principal", ancho: "completo", alinear: "centro" },
  enlace: { tamano: "enlace", ancho: "completo", alinear: "centro" },
  opcion: { tamano: "opcion", ancho: "completo", alinear: "inicio" },
  emergencia: { tamano: "emergencia", ancho: "completo", alinear: "inicio" },
  franja: { tamano: "franja", ancho: "auto", alinear: "centro" },
};

export function claseBoton({ variante = "principal", tamano, ancho, alinear, hueco = 3, extra }: OpcionesBoton = {}): string {
  const d = POR_DEFECTO[variante];
  const sinRelleno = variante === "enlace" ? "px-0" : "";
  return [
    BASE,
    VARIANTES[variante],
    sinRelleno,
    TAMANOS[tamano ?? d.tamano],
    ANCHOS[ancho ?? d.ancho],
    ALINEAR[alinear ?? d.alinear],
    HUECOS[hueco],
    extra ?? "",
  ]
    .filter(Boolean)
    .join(" ");
}
