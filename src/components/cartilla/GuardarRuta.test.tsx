// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { codigoDeRuta } from "@/domain/codigos-ruta";
import { AlmacenFalso } from "../../../tests/almacen-falso";
import { GuardarRuta } from "./GuardarRuta";

const ruta = {
  id: "alimentos",
  autoridad: "AUTORIDAD-UNICA Comisaría",
  puerta: "comisaria",
  pasos: ["PASO-UNO"],
  documentos: ["DOC-UNICO"],
  costo: "COSTO-UNICO",
} as const;
const ENLACE = `${window.location.origin}/r/${codigoDeRuta("alimentos")}`;

const escribir = vi.fn(async () => {});
const abrir = vi.fn();
const imprimir = vi.fn();
let almacen: AlmacenFalso;
let sesion: AlmacenFalso;
beforeEach(() => {
  escribir.mockClear();
  abrir.mockClear();
  imprimir.mockClear();
  almacen = new AlmacenFalso();
  sesion = new AlmacenFalso();
  vi.stubGlobal("localStorage", almacen);
  vi.stubGlobal("sessionStorage", sesion);
  vi.stubGlobal("print", imprimir);
  vi.stubGlobal("open", abrir);
  Object.defineProperty(navigator, "clipboard", { value: { writeText: escribir }, configurable: true });
});
afterEach(() => vi.unstubAllGlobals());

describe("GuardarRuta", () => {
  it("copia el enlace fijo de la ruta, sin el relato", async () => {
    render(<GuardarRuta ruta={ruta} />);
    await userEvent.click(screen.getByRole("button", { name: "Copiar enlace" }));
    expect(escribir).toHaveBeenCalledWith(ENLACE);
    expect(await screen.findByText("Enlace copiado.")).toBeTruthy();
  });

  it("el código QR se genera en el navegador, con el enlace escrito y texto para lectores de pantalla", async () => {
    const red = vi.fn();
    vi.stubGlobal("fetch", red);
    render(<GuardarRuta ruta={ruta} />);
    await userEvent.click(screen.getByRole("button", { name: "Ver código QR" }));
    const imagen = await screen.findByAltText("Código QR para abrir su ruta en otro teléfono", {}, { timeout: 10_000 });
    expect(imagen.getAttribute("src")).toMatch(/^data:image\/png;base64,/);
    expect(screen.getByText(ENLACE)).toBeTruthy();
    expect(red).not.toHaveBeenCalled();
  });

  it("WhatsApp abre wa.me con texto armado solo con datos de la ruta", async () => {
    render(<GuardarRuta ruta={ruta} />);
    await userEvent.click(screen.getByRole("button", { name: "Enviar por WhatsApp" }));
    expect(abrir).toHaveBeenCalledTimes(1);
    const [url, destino, rasgos] = abrir.mock.calls[0] as [string, string, string];
    expect(url.startsWith("https://wa.me/?text=")).toBe(true);
    const texto = decodeURIComponent(url.slice("https://wa.me/?text=".length));
    expect(texto).toContain("AUTORIDAD-UNICA");
    expect(texto).toContain("PASO-UNO");
    expect(texto).toContain(ENLACE);
    expect(destino).toBe("_blank");
    expect(rasgos).toContain("noopener");
  });

  it("imprimir en la página de la ruta llama a window.print()", async () => {
    window.history.pushState({}, "", `/r/${codigoDeRuta("alimentos")}`);
    render(<GuardarRuta ruta={ruta} />);
    await userEvent.click(screen.getByRole("button", { name: "Imprimir o guardar en PDF" }));
    expect(imprimir).toHaveBeenCalledTimes(1);
    window.history.pushState({}, "", "/");
  });

  it("imprimir desde la tarjeta primero navega a la página de la ruta", async () => {
    const ir = vi.fn();
    render(<GuardarRuta ruta={ruta} irA={ir} />);
    await userEvent.click(screen.getByRole("button", { name: "Imprimir o guardar en PDF" }));
    expect(imprimir).not.toHaveBeenCalled();
    expect(ir).toHaveBeenCalledWith(`/r/${codigoDeRuta("alimentos")}#imprimir`);
  });

  it("no escribe nada en localStorage ni sessionStorage ni cookies", async () => {
    render(<GuardarRuta ruta={ruta} irA={() => {}} />);
    for (const nombre of ["Copiar enlace", "Ver código QR", "Enviar por WhatsApp", "Imprimir o guardar en PDF"]) {
      await userEvent.click(screen.getByRole("button", { name: nombre }));
    }
    await waitFor(() => expect(screen.getByAltText(/Código QR/)).toBeTruthy(), { timeout: 10_000 });
    expect(almacen.escrituras).toEqual([]);
    expect(sesion.escrituras).toEqual([]);
    expect(document.cookie).toBe("");
  });

  it("sin código para la ruta no muestra nada", () => {
    const { container } = render(<GuardarRuta ruta={{ ...ruta, id: "desconocida" }} />);
    expect(container.textContent).toBe("");
  });
});

describe("GuardarRuta discreto", () => {
  const dibujar = () => render(<GuardarRuta ruta={{ ...ruta, puerta: "comisaria" }} discreto irA={() => {}} />);
  const PROHIBIDAS = /violencia|protecci[óo]n|agresor|denuncia/i;

  it("titula 'Datos de contacto' y no dice violencia, protección, agresor ni denuncia", () => {
    const { container } = dibujar();
    expect(screen.getByText("Datos de contacto")).toBeTruthy();
    expect(container.textContent).not.toMatch(PROHIBIDAS);
  });

  it("solo ofrece copiar los datos de contacto y WhatsApp: sin enlace, QR ni impresión", () => {
    dibujar();
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Copiar datos de contacto",
      "Enviar por WhatsApp",
    ]);
  });

  it("antes de copiar pide confirmar; lo copiado no lleva enlace", async () => {
    dibujar();
    await userEvent.click(screen.getByRole("button", { name: "Copiar datos de contacto" }));
    expect(screen.getByText("Si alguien más usa este teléfono, puede ver lo que guarde.")).toBeTruthy();
    expect(escribir).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Entiendo, continuar" }));
    const copiado = (escribir.mock.calls[0] as unknown as [string])[0];
    expect(copiado).toContain("155");
    expect(copiado).not.toContain("/r/");
    expect(copiado).not.toContain("http");
    expect(copiado).not.toMatch(PROHIBIDAS);
  });

  it("al enviar por WhatsApp pide confirmar y el texto trae solo entidad, 155 y 123, sin /r/", async () => {
    dibujar();
    await userEvent.click(screen.getByRole("button", { name: "Enviar por WhatsApp" }));
    expect(abrir).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Entiendo, continuar" }));
    const url = (abrir.mock.calls[0] as [string])[0];
    expect(url).not.toContain("%2Fr%2F");
    const texto = decodeURIComponent(url);
    expect(texto).toContain("155");
    expect(texto).toContain("123");
    expect(texto).not.toContain("/r/");
    expect(texto).not.toContain("PASO-UNO");
    expect(texto).not.toMatch(PROHIBIDAS);
  });

  it("cancelar no hace nada", async () => {
    dibujar();
    await userEvent.click(screen.getByRole("button", { name: "Copiar datos de contacto" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(escribir).not.toHaveBeenCalled();
    expect(screen.queryByText("Si alguien más usa este teléfono, puede ver lo que guarde.")).toBeNull();
  });
});

describe("GuardarRuta: íconos que dicen lo que hace cada botón", () => {
  it("cada acción lleva su propio pictograma (impresora, copiar, QR y compartir)", () => {
    render(<GuardarRuta ruta={ruta} />);
    const icono = (nombre: string | RegExp) =>
      screen.getByRole("button", { name: nombre }).querySelector("svg")?.getAttribute("data-pictograma");
    expect(icono("Copiar enlace")).toBe("copiar");
    expect(icono("Ver código QR")).toBe("qr");
    expect(icono(/Imprimir/)).toBe("imprimir");
    expect(icono("Enviar por WhatsApp")).toBe("enviar");
  });
});

describe("GuardarRuta: botones que se acomodan a la pantalla", () => {
  it("en el celular van uno debajo del otro y desde tablet en dos columnas", () => {
    render(<GuardarRuta ruta={ruta} />);
    const grupo = screen.getByRole("button", { name: "Copiar enlace" }).parentElement;
    expect(grupo?.className).toMatch(/\bgrid-cols-1\b/);
    expect(grupo?.className).toMatch(/\bsm:grid-cols-2\b/);
  });
});
