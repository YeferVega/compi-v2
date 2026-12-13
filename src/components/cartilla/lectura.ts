/** Ajustes de lectura del panel de accesibilidad. Solo viven en esta página (nada se guarda). */
export const TEMAS = ["Automático", "Claro", "Oscuro"] as const;
export type Tema = (typeof TEMAS)[number];

export interface Lectura {
  /** "Automático" sigue el modo claro u oscuro del teléfono. */
  readonly tema: Tema;
  /** Porcentaje sobre el tamaño que la persona ya eligió en su teléfono (100–160). */
  readonly letra: number;
  readonly brillo: number;
  readonly contraste: boolean;
}

export const INICIALES: Lectura = { tema: "Automático", letra: 100, brillo: 100, contraste: false };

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
