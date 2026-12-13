// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import plantillasJson from "@/data/plantillas.json";
import { AlmacenFalso } from "../../../tests/almacen-falso";
import { respuestaRuta } from "../../../tests/respuestas-falsas";
import { Redactor } from "./Redactor";
import { salirRapido } from "./salir";
import { TEXTOS_REDACTOR as T } from "./textos-redactor";

let almacen: AlmacenFalso;
let sesion: AlmacenFalso;
let fetchEspia: ReturnType<typeof vi.fn>;

beforeEach(() => {
  almacen = new AlmacenFalso();
  sesion = new AlmacenFalso();
  fetchEspia = vi.fn();
  vi.stubGlobal("localStorage", almacen);
  vi.stubGlobal("sessionStorage", sesion);
  vi.stubGlobal("fetch", fetchEspia);
});
afterEach(() => vi.unstubAllGlobals());

const ruta = (plantilla: string | null = "derecho_peticion") => respuestaRuta({ ruta: plantilla ? { plantilla } : {} }).ruta;
const abrir = async (r = ruta()) => {
  const u = userEvent.setup();
  render(<Redactor ruta={r} />);
  await u.click(screen.getByRole("button", { name: T.abrir }));
  return u;
};

async function llenar(u: ReturnType<typeof userEvent.setup>, conTexto = "VALOR-SECRETO") {
  const campos = plantillasJson.find((p) => p.id === "derecho_peticion")!.campos;
  for (const c of campos) {
    if (!c.obligatorio) continue;
    const el = screen.getByLabelText(new RegExp(`^${c.etiqueta}`));
    if (c.tipo === "fecha") fireEvent.change(el, { target: { value: "2026-12-03" } });
    else await u.type(el, `${conTexto}-${c.id}`);
  }
}

describe("Redactor: visibilidad", () => {
  it("sin plantilla en la ruta no muestra nada", () => {
    const { container } = render(<Redactor ruta={ruta(null)} />);
    expect(container.innerHTML).toBe("");
  });

  it("con una plantilla que no existe en el catálogo tampoco muestra nada", () => {
    const { container } = render(<Redactor ruta={ruta("no_existe")} />);
    expect(container.innerHTML).toBe("");
  });

  it("criterio 6: modelo sin validar dice que está en revisión jurídica", () => {
    render(<Redactor ruta={ruta()} />);
    expect(screen.getByText(T.enRevision)).toBeTruthy();
  });
});

describe("Redactor: aviso y ayuda (criterio 3)", () => {
  it("al abrir, el aviso va antes del primer campo y el enlace lleva a sitios de ayuda gratis", async () => {
    await abrir();
    const aviso = screen.getByText(T.aviso);
    expect(aviso.textContent).toBe(
      "Compi le ayuda a escribir un borrador. No es asesoría jurídica. Antes de entregarlo, pida que lo revise un abogado o un consultorio jurídico gratuito.",
    );
    const primero = screen.getAllByRole("textbox")[0]!;
    expect(aviso.compareDocumentPosition(primero) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText(T.dondeAyudan)).toBeTruthy();
    for (const nombre of ["Consultorio jurídico", "Casa de Justicia", "Personería"]) {
      const a = screen.getByRole("link", { name: nombre });
      expect(a.getAttribute("href")).toMatch(/^https:\/\//);
    }
  });

  it("antes de abrir no se ve el formulario", () => {
    render(<Redactor ruta={ruta()} />);
    expect(screen.queryByRole("textbox")).toBeNull();
  });
});

describe("Redactor: armar y botones (criterios 2, 4)", () => {
  it("con campos obligatorios vacíos anuncia cuáles faltan y no arma nada", async () => {
    const u = await abrir();
    await u.click(screen.getByRole("button", { name: T.armar }));
    const alerta = screen.getByRole("alert");
    expect(alerta.textContent).toContain("Su nombre completo");
    expect(screen.queryByTestId("borrador")).toBeNull();
  });

  it("los tres botones están desactivados hasta marcar la casilla", async () => {
    const u = await abrir();
    await llenar(u);
    await u.click(screen.getByRole("button", { name: T.armar }));
    expect(screen.getByTestId("borrador").textContent).toContain("VALOR-SECRETO-nombre");
    const botones = [T.copiar, T.descargar, T.imprimir].map((n) => screen.getByRole("button", { name: n }));
    for (const b of botones) expect((b as HTMLButtonElement).disabled).toBe(true);
    await u.click(screen.getByRole("checkbox", { name: T.entiendo }));
    for (const b of botones) expect((b as HTMLButtonElement).disabled).toBe(false);
  });

  it("cambiar un campo quita el borrador y vuelve a desactivar", async () => {
    const u = await abrir();
    await llenar(u);
    await u.click(screen.getByRole("button", { name: T.armar }));
    await u.type(screen.getByLabelText(/^Su nombre completo/), "x");
    expect(screen.queryByTestId("borrador")).toBeNull();
  });

  it("copiar usa el portapapeles solo con el documento, sin aviso", async () => {
    const u = await abrir();
    // userEvent instala su propio portapapeles falso al crear la sesión.
    const escribir = vi.spyOn(navigator.clipboard, "writeText");
    await llenar(u);
    await u.click(screen.getByRole("button", { name: T.armar }));
    await u.click(screen.getByRole("checkbox", { name: T.entiendo }));
    await u.click(screen.getByRole("button", { name: T.copiar }));
    expect(escribir).toHaveBeenCalledTimes(1);
    const copiado = String((escribir.mock.calls[0] as unknown[])[0]);
    expect(copiado).toContain("Derecho de petición");
    expect(copiado).not.toContain("Borrador hecho con Compi");
    expect(screen.getByText(T.copiado)).toBeTruthy();
  });

  it("criterio 5: imprimir pone la hoja del aviso aparte, antes del documento", async () => {
    const imprimir = vi.fn();
    vi.stubGlobal("print", imprimir);
    const u = await abrir();
    await llenar(u);
    await u.click(screen.getByRole("button", { name: T.armar }));
    await u.click(screen.getByRole("checkbox", { name: T.entiendo }));
    await u.click(screen.getByRole("button", { name: T.imprimir }));
    expect(imprimir).toHaveBeenCalled();
    const hoja = screen.getByTestId("impresion");
    const aviso = within(hoja).getByText(T.hojaAviso);
    expect(aviso.className).toContain("hoja-aviso");
    expect(screen.getByTestId("borrador").textContent).not.toContain(T.hojaAviso);
  });

  it("criterio 5: la descarga es un .txt con la hoja del aviso primero y el documento sin aviso", async () => {
    const blobs: Blob[] = [];
    const crear = vi.fn((b: Blob) => (blobs.push(b), "blob:falso"));
    const revocar = vi.fn();
    vi.stubGlobal("URL", { createObjectURL: crear, revokeObjectURL: revocar });
    const clic = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const u = await abrir();
    await llenar(u);
    await u.click(screen.getByRole("button", { name: T.armar }));
    await u.click(screen.getByRole("checkbox", { name: T.entiendo }));
    await u.click(screen.getByRole("button", { name: T.descargar }));
    expect(clic).toHaveBeenCalled();
    // La URL se revoca un momento después del clic (descarga segura en móviles).
    await vi.waitFor(() => expect(revocar).toHaveBeenCalledWith("blob:falso"), { timeout: 3000 });
    const texto = await blobs[0]!.text();
    expect(texto.startsWith(T.hojaAviso)).toBe(true);
    const [hoja, documento] = texto.split("\f");
    expect(hoja).toContain(T.hojaAviso);
    expect(documento).not.toContain("Borrador hecho con Compi");
    expect(documento).toContain("VALOR-SECRETO-nombre");
    clic.mockRestore();
  });
});

describe("Redactor: privacidad (criterio 7, R6)", () => {
  it("nada va a localStorage, sessionStorage, cookies ni fetch", async () => {
    vi.stubGlobal("print", vi.fn());
    const u = await abrir();
    await llenar(u);
    await u.click(screen.getByRole("button", { name: T.armar }));
    await u.click(screen.getByRole("checkbox", { name: T.entiendo }));
    await u.click(screen.getByRole("button", { name: T.imprimir }));
    expect(almacen.escrituras).toEqual([]);
    expect(sesion.escrituras).toEqual([]);
    expect(document.cookie).toBe("");
    expect(fetchEspia).not.toHaveBeenCalled();
  });

  it("Salir rápido borra los valores y el borrador", async () => {
    const u = await abrir();
    await llenar(u);
    await u.click(screen.getByRole("button", { name: T.armar }));
    expect(screen.getByTestId("borrador")).toBeTruthy();
    act(() => salirRapido({ cubrir: () => {}, reemplazar: () => {} }));
    expect(screen.queryByTestId("borrador")).toBeNull();
    expect(screen.queryByText(/VALOR-SECRETO/)).toBeNull();
    // Al abrir de nuevo, los campos están vacíos.
    await u.click(screen.getByRole("button", { name: T.abrir }));
    expect((screen.getByLabelText(/^Su nombre completo/) as HTMLInputElement).value).toBe("");
  });
});

describe("Redactor: accesibilidad (criterio 9)", () => {
  it("cada campo tiene label y su ayuda asociada con aria-describedby", async () => {
    await abrir();
    const campos = plantillasJson.find((p) => p.id === "derecho_peticion")!.campos;
    for (const c of campos) {
      const el = screen.getByLabelText(new RegExp(`^${c.etiqueta}`));
      const ayuda = el.getAttribute("aria-describedby");
      expect(ayuda, c.id).toBeTruthy();
      expect(document.getElementById(ayuda!)?.textContent).toBe(c.ayuda);
    }
  });

  it("los botones tienen al menos 44 px de alto", async () => {
    const u = await abrir();
    await llenar(u);
    await u.click(screen.getByRole("button", { name: T.armar }));
    for (const b of screen.getAllByRole("button")) {
      expect(b.className, b.textContent ?? "").toMatch(/min-h-(\[?(4[4-9]|[5-9]\d)px\]?|1[1-9]|[2-9]\d)/);
    }
  });
});
