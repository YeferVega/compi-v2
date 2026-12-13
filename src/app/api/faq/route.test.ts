import { afterEach, describe, expect, it, vi } from "vitest";
import { GET, maxDuration } from "@/app/api/faq/route";

describe("GET /api/faq (conexión real)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("CA37: sin DATABASE_URL → 501 no-store, sin red", async () => {
    vi.stubEnv("DATABASE_URL", "");
    const r = await GET(new Request("http://localhost/api/faq?q=deposito%20arriendo"));
    expect(r.status).toBe(501);
    expect(r.headers.get("cache-control")).toBe("no-store");
  });

  it("CA66: exporta maxDuration", () => {
    expect(maxDuration).toBe(10);
  });

  it("la llamada 31 de una IP en un minuto → 429 con Retry-After y no-store (la interfaz oculta la sección)", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-13T15:00:00Z"));
    vi.stubEnv("DATABASE_URL", "");
    const llamar = (ip: string) =>
      GET(new Request("http://localhost/api/faq?q=deposito%20arriendo", { headers: { "x-real-ip": ip } }));
    for (let i = 0; i < 30; i++) expect((await llamar("10.0.4.1")).status).toBe(501);
    const r = await llamar("10.0.4.1");
    expect(r.status).toBe(429);
    expect(r.headers.get("retry-after")).toBe("60");
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect((await llamar("10.0.4.2")).status).toBe(501);
    vi.useRealTimers();
  });
});
