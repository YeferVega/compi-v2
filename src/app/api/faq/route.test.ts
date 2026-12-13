import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/faq/route";

describe("GET /api/faq (conexión real)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("CA37: sin DATABASE_URL → 501 no-store, sin red", async () => {
    vi.stubEnv("DATABASE_URL", "");
    const r = await GET(new Request("http://localhost/api/faq?q=deposito%20arriendo"));
    expect(r.status).toBe(501);
    expect(r.headers.get("cache-control")).toBe("no-store");
  });
});
