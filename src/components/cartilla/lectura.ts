/** Ajustes de lectura del panel de accesibilidad. Solo viven en esta página (nada se guarda). */
export const TEMAS = ["Claro", "Oscuro", "Automático"] as const;
export type Tema = (typeof TEMAS)[number];

/** Paletas de alto contraste. Amarillo sobre negro es la más usada por personas con baja visión. */
export const CONTRASTES = [
  { valor: "no", nombre: "Normal" },
  { valor: "negro-blanco", nombre: "Negro sobre blanco" },
  { valor: "amarillo-negro", nombre: "Amarillo sobre negro" },
  { valor: "blanco-negro", nombre: "Blanco sobre negro" },
] as const;
export type Contraste = (typeof CONTRASTES)[number]["valor"];

export interface Lectura {
  /** "Automático" sigue el modo claro u oscuro del teléfono. */
  readonly tema: Tema;
  /** Porcentaje sobre el tamaño que la persona ya eligió en su teléfono (100–160). */
  readonly letra: number;
  readonly brillo: number;
  readonly contraste: Contraste;
}

/** Claro por defecto: es lo que mejor se lee al sol y en teléfonos sencillos. */
export const INICIALES: Lectura = { tema: "Claro", letra: 100, brillo: 100, contraste: "no" };

const CUERPO_REM = 1.1875;
const TITULO_REM = 1.875;
/** Tope para cuando la letra del teléfono y A+ están ambos al máximo: más grande estorba. */
const CUERPO_MAX_PX = 36;
const TITULO_MAX_PX = 56;

const redondear = (n: number) => Math.round(n * 10_000) / 10_000;

/**
 * Variables CSS del marco. Los tamaños van en rem, así que ya escalan con la letra del teléfono
 * (text-scale en Android, -apple-system-body en iPhone); A+ se multiplica encima, con tope.
 */
export function variablesDeLectura(lectura: Lectura) {
  const factor = lectura.letra / 100;
  return {
    "--brillo": lectura.brillo / 100,
    "--text-cuerpo": `min(${redondear(CUERPO_REM * factor)}rem, ${CUERPO_MAX_PX}px)`,
    "--text-titulo": `min(${redondear(TITULO_REM * factor)}rem, ${TITULO_MAX_PX}px)`,
  };
}
