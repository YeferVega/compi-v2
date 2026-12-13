import { describe, expect, it } from "vitest";
import { metadata } from "./layout";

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
