import { describe, expect, it, vi } from "vitest";
import { crearLimitador } from "@/domain/limite";
import { claveIp, conLimite } from "@/server/http/limite";

const peticion = (cabeceras: Record<string, string> = {}) => new Request("http://localhost/api/x", { headers: cabeceras });

describe("claveIp", () => {
  it("usa x-real-ip primero", () => {
    expect(claveIp(peticion({ "x-real-ip": "1.1.1.1", "x-forwarded-for": "2.2.2.2" }))).toBe("1.1.1.1");
  });
  it("si no, el primer valor de x-forwarded-for", () => {
    expect(claveIp(peticion({ "x-forwarded-for": " 2.2.2.2 , 3.3.3.3" }))).toBe("2.2.2.2");
  });
  it("sin cabeceras, 'desconocida'", () => {
    expect(claveIp(peticion())).toBe("desconocida");
    expect(claveIp(peticion({ "x-real-ip": "  " }))).toBe("desconocida");
  });
});

describe("conLimite", () => {
  const ok = async () => Response.json({ ok: true });

  it("CA62: la llamada 7 en el minuto → 429 con Retry-After y no-store, sin llamar al handler", async () => {
    let ahora = 0;
    const handler = vi.fn(ok);
    const log = vi.fn();
    const limitado = conLimite(handler, { limitador: crearLimitador({ max: 6, ventanaMs: 60_000, maxClaves: 10 }, () => ahora), log });
    for (let i = 0; i < 6; i++) expect((await limitado(peticion({ "x-real-ip": "9.9.9.9" }))).status).toBe(200);
    ahora = 20_000;
    const r = await limitado(peticion({ "x-real-ip": "9.9.9.9" }));
    expect(r.status).toBe(429);
    expect(r.headers.get("retry-after")).toBe("40");
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(handler).toHaveBeenCalledTimes(6);
  });

  it("otra IP no se ve afectada y a los 60 s se reinicia", async () => {
    let ahora = 0;
    const limitado = conLimite(ok, { limitador: crearLimitador({ max: 1, ventanaMs: 60_000, maxClaves: 10 }, () => ahora), log: () => {} });
    await limitado(peticion({ "x-real-ip": "1.1.1.1" }));
    expect((await limitado(peticion({ "x-real-ip": "1.1.1.1" }))).status).toBe(429);
    expect((await limitado(peticion({ "x-real-ip": "2.2.2.2" }))).status).toBe(200);
    ahora = 60_000;
    expect((await limitado(peticion({ "x-real-ip": "1.1.1.1" }))).status).toBe(200);
  });

  it("la instancia llena responde 429 sin gastar el cupo de la IP y registra 'concurrencia'", async () => {
    const pendientes: Array<() => void> = [];
    const handler = vi.fn(() => new Promise<Response>((r) => pendientes.push(() => r(Response.json({})))));
    const log = vi.fn();
    const limitado = conLimite(handler, {
      limitador: crearLimitador({ max: 2, ventanaMs: 60_000, maxClaves: 10 }, () => 0),
      maxConcurrentes: 1,
      log,
    });
    const primera = limitado(peticion({ "x-real-ip": "1.1.1.1" }));
    expect((await limitado(peticion({ "x-real-ip": "1.1.1.1" }))).status).toBe(429);
    expect(log).toHaveBeenCalledWith("[limite] concurrencia");
    pendientes[0]?.();
    await primera;
    // La segunda llamada permitida de la IP sigue disponible: el rechazo por concurrencia no la gastó.
    const segunda = limitado(peticion({ "x-real-ip": "1.1.1.1" }));
    pendientes[1]?.();
    expect((await segunda).status).toBe(200);
  });

  it("CA62: con 4 en curso, la 5.ª simultánea → 429; al terminar una (o fallar) se libera el cupo", async () => {
    const liberar: Array<() => void> = [];
    const handler = vi.fn(
      () =>
        new Promise<Response>((resolve, reject) => {
          const primera = liberar.length === 0;
          liberar.push(() => (primera ? reject(new Error("falla")) : resolve(Response.json({}))));
        }),
    );
    const limitado = conLimite(handler, {
      limitador: crearLimitador({ max: 100, ventanaMs: 60_000, maxClaves: 10 }, () => 0),
      maxConcurrentes: 4,
      log: () => {},
    });
    const en_curso = [1, 2, 3, 4].map(() => limitado(peticion()));
    const quinta = await limitado(peticion());
    expect(quinta.status).toBe(429);
    expect(quinta.headers.get("cache-control")).toBe("no-store");
    expect(quinta.headers.get("retry-after")).toBeTruthy();
    expect(handler).toHaveBeenCalledTimes(4);

    liberar[0]?.(); // la primera falla: el cupo se libera igual
    await expect(en_curso[0]).rejects.toThrow("falla");
    const sexta = limitado(peticion());
    expect(handler).toHaveBeenCalledTimes(5);
    liberar.slice(1).forEach((f) => f());
    await Promise.all([...en_curso.slice(1), sexta]);
  });

  it("CA64: el 429 solo registra el tipo, nunca la IP", async () => {
    const log = vi.fn();
    const limitado = conLimite(ok, { limitador: crearLimitador({ max: 1, ventanaMs: 60_000, maxClaves: 10 }, () => 0), log });
    await limitado(peticion({ "x-real-ip": "203.0.113.7" }));
    await limitado(peticion({ "x-real-ip": "203.0.113.7" }));
    expect(log).toHaveBeenCalledWith("[limite] limite_ip");
    expect(JSON.stringify(log.mock.calls)).not.toContain("203.0.113.7");
  });
});
