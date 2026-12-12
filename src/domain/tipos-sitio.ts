/** Tipos de sede para "Dónde queda". Solo comisarías y casas de justicia tienen datos propios. */
export const TIPOS_SITIO = {
  comisaria_familia: { nombre: "Comisaría de Familia", plural: "comisarías de familia", busqueda: "Comisaría de Familia" },
  casa_justicia: { nombre: "Casa de Justicia", plural: "casas de justicia", busqueda: "Casa de Justicia" },
  consultorio_juridico: {
    nombre: "Consultorio jurídico",
    plural: "consultorios jurídicos de universidades",
    busqueda: "consultorio jurídico universidad",
  },
  icbf: { nombre: "Bienestar Familiar (ICBF)", plural: "centros zonales del ICBF", busqueda: "ICBF centro zonal" },
  inspeccion_policia: { nombre: "Inspección de Policía", plural: "inspecciones de Policía", busqueda: "Inspección de Policía" },
  fiscalia: { nombre: "Fiscalía", plural: "salas de denuncia de la Fiscalía", busqueda: "Fiscalía denuncias" },
  sic: {
    nombre: "Superintendencia de Industria y Comercio (SIC)",
    plural: "puntos de atención de la SIC",
    busqueda: "Superintendencia de Industria y Comercio",
  },
  personeria: { nombre: "Personería", plural: "personerías", busqueda: "Personería" },
} as const;

export type TipoSitio = keyof typeof TIPOS_SITIO;

export const IDS_TIPO_SITIO = Object.keys(TIPOS_SITIO) as [TipoSitio, ...TipoSitio[]];
