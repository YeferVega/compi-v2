// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AlmacenFalso } from "../../tests/almacen-falso";
import { BarraAccesibilidad } from "@/components/BarraAccesibilidad";
import { CLAVE } from "@/components/preferencias";

beforeEach(() => {
  vi.stubGlobal("localStorage", new AlmacenFalso());
  document.documentElement.dataset.tema = "claro";
  document.documentElement.dataset.letra = "0";
  window.matchMedia ??= ((q: string) => ({
    matches: false,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});

describe("BarraAccesibilidad", () => {
  it("el botón de modo noche usa aria-pressed y cambia el tema", async () => {
    const u = userEvent.setup();
    render(<BarraAccesibilidad />);
    const noche = screen.getByRole("button", { name: /noche/i });
    expect(noche.getAttribute("aria-pressed")).toBe("false");
    await u.click(noche);
    expect(document.documentElement.dataset.tema).toBe("oscuro");
    expect((await screen.findByRole("button", { name: /noche/i })).getAttribute("aria-pressed")).toBe("true");
  });

  it("A− está desactivado en el nivel 0 y A+ sube la letra y lo anuncia", async () => {
    const u = userEvent.setup();
    render(<BarraAccesibilidad />);
    expect((screen.getByRole("button", { name: /más pequeña/i }) as HTMLButtonElement).disabled).toBe(true);
    await u.click(screen.getByRole("button", { name: /más grande/i }));
    expect(document.documentElement.dataset.letra).toBe("1");
    expect(screen.getByRole("status").textContent).toBe("Letra tamaño 2 de 4");
    expect(JSON.parse(localStorage.getItem(CLAVE) ?? "{}")).toMatchObject({ letra: 1 });
  });

  it("A+ se desactiva en el nivel máximo", async () => {
    document.documentElement.dataset.letra = "3";
    render(<BarraAccesibilidad />);
    expect(((await screen.findByRole("button", { name: /más grande/i })) as HTMLButtonElement).disabled).toBe(true);
  });

  it("sin síntesis de voz no aparece 'Escuchar la página'", () => {
    render(<BarraAccesibilidad />);
    expect(screen.queryByRole("button", { name: /escuchar/i })).toBeNull();
  });
});
