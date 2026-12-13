import { describe, expect, it, vi } from "vitest";
import { metadata } from "./layout";

// next/font solo existe en el build de Next; aquí basta con un sustituto que devuelva clases.
vi.mock("next/font/google", () => ({
  Atkinson_Hyperlegible_Next: () => ({ className: "fuente", variable: "--fuente" }),
}));

describe("metadata discreta (la pestaña no delata el tema)", () => {
  it("el título es exactamente 'Compi'", () => {
    expect(metadata.title).toBe("Compi");
  });

  it("la descripción no nombra justicia, violencia, denuncia ni protección", () => {
    expect(String(metadata.description)).not.toMatch(/justicia|violencia|denuncia|protecci[oó]n/i);
  });

  it("mantiene referrer y text-scale", () => {
    expect(metadata.referrer).toBe("no-referrer");
    expect(metadata.other).toEqual({ "text-scale": "scale" });
  });
});
