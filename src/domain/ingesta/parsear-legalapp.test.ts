import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ItemContenidoSchema } from "@/domain/contenido";
import { MINIMO_ITEMS } from "@/domain/ingesta/ingerir";
import {
  extraerUrlsTramites,
  limpiarMarkdown,
  parsearDetalleTramite,
  parsearFaq,
  parsearGlosario,
} from "@/domain/ingesta/parsear-legalapp";

const fixture = (nombre: string) => readFileSync(`tests/fixtures/legalapp/${nombre}`, "utf8");
const BASE = "https://www.minjusticia.gov.co/programas-co/LegalApp/Paginas/";
const URL_VECINO = `${BASE}Que-hacer-si-tengo-conflictos-de-convivencia-con-un-vecino.aspx`;
const URL_ARRIENDO = `${BASE}arrendamiento.aspx`;
const PIE = /Línea Gratuita|Línea Anticorrupción|Código Postal/;

describe("limpiarMarkdown", () => {
  it("quita espacios de ancho cero, escapes de guion y líneas vacías repetidas", () => {
    expect(limpiarMarkdown("Ley 18​01 de 2016\n\n\n\n\\- Policía\n ​ \n")).toBe("Ley 1801 de 2016\n\n- Policía");
  });

  it("quita imágenes", () => {
    expect(limpiarMarkdown("![](https://x/logo.png)Texto")).toBe("Texto");
  });
});

describe("parsearDetalleTramite (CA32)", () => {
  const vecino = parsearDetalleTramite(fixture("detalle-vecino.md"), URL_VECINO);

  it("saca pregunta, título corto, categoría y entidades", () => {
    expect(vecino).toMatchObject({
      fuente: "legalapp",
      fuente_url: URL_VECINO,
      tipo: "tramite",
      pregunta: "¿Qué hacer si tengo conflictos de convivencia con un vecino?",
      titulo: "Conflictos vecinales",
      categoria: "Seguridad y Tranquilidad",
    });
    expect(vecino?.entidad).toContain("Inspección De Policía");
    expect(vecino?.entidad).toContain("Casa De Justicia");
  });

  it("el cuerpo trae pasos y normativa limpios, sin cabecera ni pie", () => {
    const cuerpo = vecino?.respuesta_md ?? "";
    expect(cuerpo).toContain("acuerdo amigable");
    expect(cuerpo).toContain("Ley 1801 de 2016");
    expect(cuerpo).not.toMatch(/​|Contenido de la página|Centro de relevo|Reducir letra/);
    expect(cuerpo).not.toMatch(PIE);
    // Ni los controles de la página (valoración, compartir, imprimir).
    expect(cuerpo).not.toMatch(/ContenidoAdicional|Fué útil|Imprimir|Compartir/);
    expect(cuerpo.trimEnd()).toMatch(/T-166\/09\.$/);
    expect(ItemContenidoSchema.safeParse(vecino).success).toBe(true);
  });

  it("sin título corto usa la pregunta, y corta en 'Rutas Jurídicas Relacionadas'", () => {
    const item = parsearDetalleTramite(fixture("detalle-arrendamiento.md"), URL_ARRIENDO);
    expect(item?.titulo).toBe(item?.pregunta);
    expect(item?.pregunta).toMatch(/^¿Qué puedo hacer frente al contrato de arrendamiento/);
    expect(item?.categoria).toBe("Civil");
    expect(item?.respuesta_md).toContain("Ley 820 de 2003");
    expect(item?.respuesta_md).not.toContain("Rutas Jurídicas Relacionadas");
    expect(ItemContenidoSchema.safeParse(item).success).toBe(true);
  });

  it("una página 'No se encontró' o sin título → null", () => {
    expect(parsearDetalleTramite("# No se encontró la página\n\nContenido de la página", URL_VECINO)).toBeNull();
    expect(parsearDetalleTramite("solo texto", URL_VECINO)).toBeNull();
  });
});

describe("parsearGlosario (CA32)", () => {
  const items = parsearGlosario(fixture("glosario.md"), `${BASE}glosario-legalapp.aspx`);

  it("saca un ítem por término, con URL única", () => {
    expect(items.length).toBeGreaterThan(200);
    expect(items[0]).toMatchObject({ tipo: "glosario", titulo: "A contrario sensu", respuesta_md: "En sentido contrario" });
    expect(new Set(items.map((i) => i.fuente_url)).size).toBe(items.length);
  });

  it("todos son válidos y ninguno arrastra el pie de página", () => {
    expect(items.every((i) => ItemContenidoSchema.safeParse(i).success)).toBe(true);
    expect(items.some((i) => PIE.test(i.respuesta_md))).toBe(false);
  });
});

describe("parsearFaq (CA32)", () => {
  const items = parsearFaq(fixture("faq.md"), `${BASE}Preguntas-frecuentes-.aspx`);

  it("saca las 7 preguntas con su respuesta", () => {
    expect(items).toHaveLength(7);
    expect(items[0]).toMatchObject({ tipo: "faq", pregunta: "¿Qué puede encontrar aquí?" });
    expect(items[0]?.respuesta_md).toContain("a qué autoridad acudir");
    expect(items.some((i) => PIE.test(i.respuesta_md))).toBe(false);
    expect(items.every((i) => ItemContenidoSchema.safeParse(i).success)).toBe(true);
  });

  it("con todo junto supera el mínimo de la ingesta", () => {
    expect(items.length + parsearGlosario(fixture("glosario.md"), BASE).length).toBeGreaterThanOrEqual(MINIMO_ITEMS);
  });
});

describe("extraerUrlsTramites", () => {
  const html = `
    <a href="${BASE}Inicio.aspx">Inicio</a>
    <a href="${BASE}%C2%BFC%C3%B3mo-solicitar-copias.aspx"><b>¿Cómo solicitar copias?</b></a>
    <a href="${BASE}Que-hacer-si-tengo-conflictos.aspx">Vecinos</a>
    <a href="${BASE}Que-hacer-si-tengo-conflictos.aspx">otra vez</a>
    <a href="https://otro.sitio/Paginas/x.aspx">fuera</a>
    <a href="javascript:alert(1)">mal</a>
    <div id="tramitepagina"><a href="${BASE}Pagina-del-paginador.aspx">2</a></div>`;

  it("devuelve los trámites del listado, únicos, sin navegación, paginador ni otros sitios", () => {
    expect(extraerUrlsTramites(html)).toEqual([
      `${BASE}%C2%BFC%C3%B3mo-solicitar-copias.aspx`,
      `${BASE}Que-hacer-si-tengo-conflictos.aspx`,
    ]);
  });
});
