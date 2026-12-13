// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AlmacenFalso } from "../../../tests/almacen-falso";
import { Marco } from "./Marco";

let almacen: AlmacenFalso;
beforeEach(() => {
  almacen = new AlmacenFalso();
  vi.stubGlobal("localStorage", almacen);
});
afterEach(() => vi.unstubAllGlobals());

const marco = () => document.querySelector<HTMLElement>(".compi")!;

async function abrirPanel(u: ReturnType<typeof userEvent.setup>) {
  await u.click(screen.getByRole("button", { name: "Ajustes de accesibilidad" }));
}

describe("Ajustes de accesibilidad (CA77)", () => {
  it("Oscuro, letra 160, brillo 70 y alto contraste se reflejan en el marco, con tope de 36 px", async () => {
    const u = userEvent.setup();
    render(<Marco>contenido</Marco>);
    await abrirPanel(u);
    await u.click(screen.getByRole("radio", { name: "Oscuro" }));
    fireEvent.change(screen.getByLabelText("Tamaño de letra"), { target: { value: "160" } });
    fireEvent.change(screen.getByLabelText("Brillo de la página"), { target: { value: "70" } });
    await u.click(screen.getByRole("checkbox", { name: "Alto contraste" }));

    expect(marco().dataset.tema).toBe("Oscuro");
    expect(marco().dataset.contraste).toBe("true");
    expect(marco().style.getPropertyValue("--brillo")).toBe("0.7");
    expect(marco().style.getPropertyValue("--text-cuerpo")).toBe("min(1.9rem, 36px)");
  });

  it("Restablecer vuelve a Automático, 100 %, 100 % y sin alto contraste", async () => {
    const u = userEvent.setup();
    render(<Marco>contenido</Marco>);
    await abrirPanel(u);
    await u.click(screen.getByRole("radio", { name: "Oscuro" }));
    await u.click(screen.getByRole("checkbox", { name: "Alto contraste" }));
    await u.click(screen.getByRole("button", { name: "Restablecer ajustes" }));
    expect(marco().dataset.tema).toBe("Automático");
    expect(marco().dataset.contraste).toBe("false");
    expect(marco().style.getPropertyValue("--brillo")).toBe("1");
  });

  it("no escribe en ningún almacenamiento y borra la clave vieja 'compi-preferencias'", async () => {
    almacen.setItem("compi-preferencias", '{"tema":"oscuro"}');
    almacen.escrituras.length = 0;
    const u = userEvent.setup();
    const sesion = vi.spyOn(Storage.prototype, "setItem");
    render(<Marco>contenido</Marco>);
    await abrirPanel(u);
    await u.click(screen.getByRole("radio", { name: "Claro" }));
    fireEvent.change(screen.getByLabelText("Tamaño de letra"), { target: { value: "130" } });
    expect(almacen.escrituras).toEqual([]);
    expect(sesion).not.toHaveBeenCalled();
    expect(almacen.getItem("compi-preferencias")).toBeNull();
  });

  it("sin <dialog> (sin showModal) el panel se abre como bloque normal", async () => {
    const u = userEvent.setup();
    render(<Marco>contenido</Marco>);
    const dialogo = document.querySelector("dialog")!;
    Object.defineProperty(dialogo, "showModal", { value: undefined, configurable: true });
    await abrirPanel(u);
    expect(dialogo.hasAttribute("open")).toBe(true);
    await u.click(screen.getByRole("button", { name: "Cerrar ajustes" }));
  });

  it("la franja siempre tiene 'compi' y 'discreto' lo deja solo para lectores de pantalla (CA72)", () => {
    const { unmount } = render(<Marco discreto sinPie>contenido</Marco>);
    expect(screen.getByText("compi").className).toContain("sr-only");
    expect(document.querySelector("footer")).toBeNull();
    unmount();
    render(<Marco>contenido</Marco>);
    expect(screen.getByText("compi").className).not.toContain("sr-only");
    expect(document.querySelector("footer")).not.toBeNull();
  });
});

describe("Ajustes: lo que tenía la barra anterior", () => {
  it("la letra se limita a 100–160 % (antes: A− y A+ deshabilitados en los extremos)", async () => {
    const u = userEvent.setup();
    render(<Marco>contenido</Marco>);
    await abrirPanel(u);
    const letra = screen.getByLabelText("Tamaño de letra") as HTMLInputElement;
    expect(letra.min).toBe("100");
    expect(letra.max).toBe("160");
  });

  it("al cambiar la letra se anuncia el nuevo tamaño a los lectores de pantalla", async () => {
    const u = userEvent.setup();
    render(<Marco>contenido</Marco>);
    await abrirPanel(u);
    fireEvent.change(screen.getByLabelText("Tamaño de letra"), { target: { value: "130" } });
    expect(screen.getByRole("status").textContent).toContain("130");
  });

  it("sin síntesis de voz en el teléfono no aparece 'Escuchar la página'", async () => {
    vi.stubGlobal("speechSynthesis", undefined);
    const u = userEvent.setup();
    render(<Marco>contenido</Marco>);
    await abrirPanel(u);
    expect(screen.queryByRole("button", { name: "Escuchar la página" })).toBeNull();
  });
});
