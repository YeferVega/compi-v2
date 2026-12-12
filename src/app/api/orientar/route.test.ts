import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/orientar/route";

function peticion(cuerpo: unknown, crudo = false): Request {
  return new Request("http://localhost/api/orientar", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: crudo ? (cuerpo as string) : JSON.stringify(cuerpo),
  });
}

const respuestas = (n: number) => Array.from({ length: n }, (_, i) => ({ pregunta: `P${i}`, respuesta: `R${i}` }));

describe("POST /api/orientar", () => {
  beforeEach(() => {
    // Sin IA: la suite nunca llama a la red.
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("ORIENTA_USAR_IA", "");
  });

  it("CA17: un cuerpo que no es JSON → 400", async () => {
    const r = await POST(peticion("{no es json", true));
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ error: "El cuerpo debe ser JSON" });
  });

  it("CA17: un texto de 2 caracteres → 400 con mensaje claro", async () => {
    const r = await POST(peticion({ texto: "ab" }));
    expect(r.status).toBe(400);
    expect((await r.json()).error).toBe("Cuéntenos un poco más");
  });

  it("los espacios no cuentan para el mínimo", async () => {
    expect((await POST(peticion({ texto: "  ab   " }))).status).toBe(400);
  });

  it("CA17: 3 respuestas → 400", async () => {
    expect((await POST(peticion({ texto: "tengo un problema", respuestas: respuestas(3) }))).status).toBe(400);
  });

  it("un texto de 2001 caracteres → 400; de 2000, 200", async () => {
    expect((await POST(peticion({ texto: "a".repeat(2001) }))).status).toBe(400);
    expect((await POST(peticion({ texto: "a".repeat(2000) }))).status).toBe(200);
  });

  it("respuestas que no son un arreglo → 400", async () => {
    expect((await POST(peticion({ texto: "tengo un problema", respuestas: "si" }))).status).toBe(400);
  });

  it("seguridad: un cuerpo de más de 16 KB → 413 sin parsearlo", async () => {
    const r = await POST(peticion({ texto: "a".repeat(17_000) }));
    expect(r.status).toBe(413);
    expect((await r.json()).error).toBeTypeOf("string");
  });

  it("seguridad: un cuerpo chunked de más de 16 KB → 413 sin leerlo entero", async () => {
    let enviados = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(c) {
        enviados += 1;
        if (enviados > 1000) c.close();
        else c.enqueue(new TextEncoder().encode("a".repeat(4096)));
      },
    });
    const req = new Request("http://localhost/api/orientar", { method: "POST", body, duplex: "half" } as RequestInit);
    const r = await POST(req);
    expect(r.status).toBe(413);
    expect(enviados).toBeLessThan(20);
  });

  it("seguridad: la respuesta no expone las palabras clave de la matriz", async () => {
    const cuerpo = await (await POST(peticion({ texto: "mi vecino pone musica a todo volumen" }))).json();
    expect(cuerpo.ruta).not.toHaveProperty("palabras_clave");
  });

  it("un caso válido sin IA → 200 con la ruta de la matriz", async () => {
    const r = await POST(peticion({ texto: "mi vecino pone musica a todo volumen hasta las 3 am" }));
    expect(r.status).toBe(200);
    const cuerpo = await r.json();
    expect(cuerpo).toMatchObject({ tipo: "ruta", modo: "sin_ia", ruta: { id: "convivencia_vecinos" } });
  });

  it("un caso urgente sin IA → ruta de violencia y urgente", async () => {
    const cuerpo = await (await POST(peticion({ texto: "mi pareja me pegó anoche y tengo miedo" }))).json();
    expect(cuerpo).toMatchObject({ tipo: "ruta", urgente: true, ruta: { id: "violencia_familiar" } });
  });
});
