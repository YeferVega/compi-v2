/**
 * Textos fijos de la interfaz que no salen de la matriz de rutas.
 * TODO pendiente de revisión del abogado: todo este archivo. Lo que sea jurídico
 * (líneas de emergencia, avisos) debe validarse antes del lanzamiento.
 */

/**
 * Banda de urgencia (R2): línea nacional de emergencias y línea de orientación a
 * mujeres víctimas de violencia. Vale para cualquier ruta urgente, incluida la derivación a una persona.
 * Pendiente de revisión del abogado.
 */
export const BANDA_URGENCIA = {
  titulo: "Si usted o alguien está en peligro, llame al 123 ahora.",
  detalle: "Línea 155: orientación gratuita para mujeres víctimas de violencia.",
} as const;

/** Se muestra cuando se deriva a una persona por falta de certeza (R4). Pendiente de revisión del abogado. */
export const AVISO_DERIVACION =
  "No tenemos certeza de la entidad correcta para su caso. Para no darle una ruta equivocada, le recomendamos hablar con una persona.";

/** Sección "Habla con una persona": aparece siempre en la tarjeta. Pendiente de revisión del abogado. */
export const HABLA_CON_PERSONA = {
  titulo: "Habla con una persona",
  texto: "En las Casas de Justicia y en los consultorios jurídicos de las universidades le orientan gratis.",
  /** Personas reales a quienes acudir en la pantalla de remisión. Pendiente de revisión del abogado. */
  opciones: [
    { nombre: "Casa de Justicia", descripcion: "Le orientan gratis y le dicen a dónde ir." },
    {
      nombre: "Consultorio jurídico de una universidad",
      descripcion: "Estudiantes de derecho le orientan gratis.",
    },
    { nombre: "Personería municipal", descripcion: "Le explican sus derechos y los trámites." },
  ],
  /** Ruta sin validar por el abogado, dentro del desplegable. */
  enRevision: "Un abogado todavía revisa esta orientación. Si tiene dudas, hable con una persona.",
} as const;

/** Aviso visible siempre (constitución §3: orientación, no asesoría). Pendiente de revisión del abogado. */
export const AVISO_ORIENTACION =
  "Orientación, no asesoría. Compi le dice a dónde ir; no le dice qué estrategia seguir ni reemplaza a un abogado.";

/**
 * Aviso de la Ley 1581 de 2012 antes de la primera grabación (borrador).
 * Si cambia el texto, hay que subir AVISO_VOZ_VERSION en aviso-voz.ts. Pendiente de revisión del abogado.
 */
export const AVISO_VOZ = {
  linea: "Su voz se envía a otra empresa para pasarla a texto. No la guardamos.",
  titulo: "Antes de hablar",
  texto:
    "Para pasar su voz a texto, la enviamos a OpenAI o al servicio de voz de su teléfono (Google o Apple). Compi no guarda su voz ni lo que cuenta. No diga nombres, cédulas ni direcciones. Puede escribir su caso si lo prefiere.",
  aceptar: "Entiendo, quiero hablar",
  rechazar: "Prefiero escribir",
  /** Va después del texto legal: anticipa la ventana del navegador, que Compi no puede cambiar. */
  permitir: "Después, su teléfono le va a preguntar si deja usar el micrófono. Toque «Permitir».",
} as const;

/** Si la persona bloqueó el micrófono: pasos para volver a permitirlo, o escribir. */
export const MICROFONO_BLOQUEADO = {
  titulo: "El micrófono está bloqueado",
  intro: "Para hablar, permita el uso del micrófono.",
  pasos: [
    "Toque el candado que está junto a la dirección de la página.",
    "Busque «Micrófono» y elija «Permitir».",
    "Vuelva a tocar «Hablar».",
  ],
} as const;

/**
 * Desplegable de la pantalla de inicio: qué pasa con lo que la persona escribe o dice (R6, Ley 1581).
 * Pendiente de revisión del abogado.
 */
export const CUIDADO_DATOS = {
  titulo: "Cómo cuidamos lo que escribe",
  parrafos: [
    "No guardamos lo que usted escribe ni lo que dice. Un servicio de inteligencia artificial (Claude, de Anthropic) lo lee solo para entender su caso.",
    "Si usted habla, su voz se envía a OpenAI o al servicio de voz de su teléfono (Google o Apple). Allí la pasan a texto. Nosotros no la guardamos.",
    "Si alguien se acerca, toque «Salir rápido», arriba. Compi se cierra y abre otra página.",
    "No le pedimos su nombre ni su cédula. La Ley 1581 de 2012 protege sus datos.",
  ],
} as const;

/**
 * Pantalla de ruta urgente (R2): la acogida va primero y sin preguntas.
 * Pendiente de revisión del abogado: todo este bloque.
 */
export const URGENTE = {
  acogida: "Lo que usted vive es serio y no es su culpa. Aquí le decimos cómo pedir ayuda ahora.",
  audifonos: "Si alguien puede oír, use audífonos.",
  emergencia: { antes: "Si está en peligro ahora,", accion: "llame al 123", numero: "123" },
  lineasTitulo: "Líneas gratis para orientarle:",
  /**
   * Solo se publican la 123 y la 155 (ya estaban aceptadas).
   * Pendiente de validación del abogado, NO publicadas: 141 (ICBF), 122 (Fiscalía) y la Línea Púrpura de Bogotá.
   */
  lineas: [
    {
      numero: "155",
      nombre: "Línea 155",
      descripcion: "Orientación gratis para mujeres víctimas de violencia.",
    },
  ],
  llevar: "Si puede, lleve:",
  otroProblema: "Consultar otro problema",
} as const;

/** Desplegable "Cómo navegar más seguro" de la ruta urgente. Pendiente de revisión del abogado. */
export const NAVEGAR_SEGURO = {
  titulo: "Cómo navegar más seguro",
  intro: "Si alguien se acerca, toque «Salir rápido», arriba. Compi se cierra y abre otra página.",
  consejos: [
    "Use una pestaña privada o de incógnito: no guarda lo que usted busca.",
    "Si puede, use un celular o computador que no sea de su casa, por ejemplo el de una biblioteca.",
    "No borre todo su historial de golpe: puede llamar la atención. Borre solo las páginas de Compi.",
  ],
  cierre: "Compi no guarda lo que usted escribe ni lo que dice.",
} as const;
