import { describe, expect, it } from "vitest";
import { type ItemContenido, ItemContenidoSchema } from "@/domain/contenido";

const valido: ItemContenido = {
  fuente: "legalapp",
  fuente_url: "https://www.minjusticia.gov.co/programas-co/LegalApp/Paginas/x.aspx",
  tipo: "tramite",
  titulo: "Conflictos vecinales",
  pregunta: "¿Qué hacer?",
  respuesta_md: "Hable con su vecino. [Código de Policía](https://suin-juriscol.gov.co/viewDocument.asp?id=30021736)",
  entidad: null,
  categoria: null,
};
const acepta = (cambios: Partial<ItemContenido>) => ItemContenidoSchema.safeParse({ ...valido, ...cambios }).success;

describe("ItemContenidoSchema: el contenido scrapeado es dato, no código (seguridad M1)", () => {
  it("acepta Markdown normal con enlaces https", () => {
    expect(acepta({})).toBe(true);
  });

  it.each([
    ["enlace javascript:", "[clic](javascript:alert(1))"],
    ["enlace data:", "[clic](data:text/html;base64,PHNjcmlwdD4=)"],
    ["enlace vbscript:", "[clic](VBScript:msgbox)"],
    ["script", "Texto <script>robar()</script>"],
    ["iframe", "<iframe src=https://malo.example></iframe>"],
    ["manejador de evento", '<img src=x onerror="robar()">'],
  ])("rechaza %s en la respuesta", (_, respuesta_md) => {
    expect(acepta({ respuesta_md })).toBe(false);
  });

  it("revisa también título y pregunta", () => {
    expect(acepta({ titulo: "<script>x</script>" })).toBe(false);
    expect(acepta({ pregunta: "[x](javascript:void 0)" })).toBe(false);
  });

  it("fuente_url: solo https y dominios del Estado (.gov.co)", () => {
    expect(acepta({ fuente_url: "http://www.minjusticia.gov.co/x.aspx" })).toBe(false);
    expect(acepta({ fuente_url: "https://minjusticia.gov.co.malo.example/x" })).toBe(false);
    expect(acepta({ fuente_url: "https://www.suit.gov.co/tramite/1" })).toBe(true);
  });
});
