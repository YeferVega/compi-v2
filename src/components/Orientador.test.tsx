// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Orientador } from "@/components/Orientador";
import { MATRIZ } from "@/domain/matriz";
import { AlmacenFalso } from "../../tests/almacen-falso";
import { respuestaPregunta, respuestaRuta } from "../../tests/respuestas-falsas";
import { pasarAEscribir } from "../../tests/escribir";

const RELATO = "RELATO-SECRETO-DE-LA-PERSONA mi vecino hace ruido";
let almacen: AlmacenFalso;
let cuerpos: Array<{ texto: string; respuestas: Array<{ pregunta: string; respuesta: string }> }>;
let respuestas: Array<() => Response | Promise<Response>>;
const espias = {} as Record<string, ReturnType<typeof vi.spyOn>>;

const json = (cuerpo: unknown, status = 200) => () => new Response(JSON.stringify(cuerpo), { status });

beforeEach(() => {
  almacen = new AlmacenFalso();
  vi.stubGlobal("localStorage", almacen);
  cuerpos = [];
  respuestas = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      if (typeof init?.body === "string") cuerpos.push(JSON.parse(init.body));
      const siguiente = respuestas.shift();
      if (!siguiente) throw new TypeError("sin conexión");
      return siguiente();
    }),
  );
  for (const m of ["log", "error", "warn", "info"] as const) espias[m] = vi.spyOn(console, m).mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function escribirYEnviar(u: ReturnType<typeof userEvent.setup>, texto = RELATO) {
  await u.type(screen.getByLabelText(/escriba qué le pasa/i), texto);
  await u.click(screen.getByRole("button", { name: "Ver a dónde ir" }));
}

describe("Orientador: flujo y foco (CA55, CA59b)", () => {
  it("una pregunta se muestra con el foco en su título; 'No sé' envía esa respuesta", async () => {
    const u = userEvent.setup();
    respuestas.push(json(respuestaPregunta()), json(respuestaRuta()));
    render(<Orientador />);
    pasarAEscribir();
    await escribirYEnviar(u);
    const h1 = await screen.findByRole("heading", { level: 1, name: /PREGUNTA-UNICA/ });
    expect(document.activeElement).toBe(h1);
    await u.click(screen.getByRole("button", { name: "No sé" }));
    await screen.findByRole("heading", { level: 2, name: "Vaya a" });
    expect(cuerpos[1]?.respuestas).toEqual([{ pregunta: "¿PREGUNTA-UNICA hay contrato?", respuesta: "No sé" }]);
    // CA59b enmendado: el foco va al h1 nuevo (la autoridad), ya no a un h2.
    expect(document.activeElement?.tagName).toBe("H1");
    expect(document.activeElement?.textContent).toContain("AUTORIDAD-UNICA");
  });

  it("si llega una tercera pregunta con 2 respuestas enviadas, no la envía y muestra 'Hable con una persona'", async () => {
    const u = userEvent.setup();
    respuestas.push(json(respuestaPregunta("¿Uno?")), json(respuestaPregunta("¿Dos?")), json(respuestaPregunta("¿Tres?")));
    render(<Orientador />);
    pasarAEscribir();
    await escribirYEnviar(u);
    await u.click(await screen.findByRole("button", { name: "No sé" }));
    await screen.findByRole("heading", { name: "¿Dos?" });
    await u.click(screen.getByRole("button", { name: "No sé" }));
    const alerta = await screen.findByRole("alert");
    expect(alerta.textContent).toMatch(/Hable con una persona/);
    expect(cuerpos).toHaveLength(3);
    expect(cuerpos[2]?.respuestas).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "No sé" })).toBeNull();
  });

  it("un relato de menos de 3 caracteres da un error local y no llama a la red", async () => {
    const u = userEvent.setup();
    render(<Orientador />);
    pasarAEscribir();
    await escribirYEnviar(u, "ab");
    expect((await screen.findByRole("alert")).textContent).toMatch(/un poco más/);
    expect(cuerpos).toHaveLength(0);
  });

  it("anuncia 'Buscando a dónde ir…' en una sola región de estado mientras carga", async () => {
    const u = userEvent.setup();
    let soltar: (r: Response) => void = () => {};
    respuestas.push(() => new Promise<Response>((r) => (soltar = r)));
    render(<Orientador />);
    pasarAEscribir();
    await escribirYEnviar(u);
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(screen.getByRole("status").textContent).toBe("Buscando a dónde ir…");
    soltar(new Response(JSON.stringify(respuestaRuta()), { status: 200 }));
    await screen.findByRole("heading", { name: "Vaya a" });
  });

  it("Consultar otro problema vuelve al inicio con el foco en el título y sin relato", async () => {
    const u = userEvent.setup();
    respuestas.push(json(respuestaRuta()));
    render(<Orientador />);
    pasarAEscribir();
    await escribirYEnviar(u);
    await u.click(await screen.findByRole("button", { name: "Consultar otro problema" }));
    const h2 = await screen.findByRole("heading", { level: 1, name: /qué le está pasando/i });
    expect(document.activeElement).toBe(h2);
    pasarAEscribir();
    expect((screen.getByLabelText(/escriba qué le pasa/i) as HTMLTextAreaElement).value).toBe("");
  });

  it("'¿No es su caso? Cuéntelo otra vez' también vuelve al inicio sin relato", async () => {
    const u = userEvent.setup();
    respuestas.push(json(respuestaRuta()));
    render(<Orientador />);
    pasarAEscribir();
    await escribirYEnviar(u);
    await u.click(await screen.findByRole("button", { name: "¿No es su caso? Cuéntelo otra vez" }));
    await screen.findByRole("heading", { level: 1, name: /qué le está pasando/i });
    pasarAEscribir();
    expect((screen.getByLabelText(/escriba qué le pasa/i) as HTMLTextAreaElement).value).toBe("");
  });
});

describe("Orientador: fallos (CA53, CA59b)", () => {
  it("si fetch rechaza: alerta 'No hay conexión', texto conservado y botón activo", async () => {
    const u = userEvent.setup();
    // Un TypeError (sin red) ahora orienta en el teléfono; el tiempo agotado sigue siendo un error.
    respuestas.push(() => {
      throw new DOMException("tiempo agotado", "TimeoutError");
    });
    render(<Orientador />);
    pasarAEscribir();
    await escribirYEnviar(u);
    expect((await screen.findByRole("alert")).textContent).toMatch(/No hay conexión/);
    expect((screen.getByLabelText(/escriba qué le pasa/i) as HTMLTextAreaElement).value).toBe(RELATO);
    expect((screen.getByRole("button", { name: "Ver a dónde ir" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("una respuesta que no pasa el esquema no muestra tarjeta y sí un error", async () => {
    const u = userEvent.setup();
    respuestas.push(json({ tipo: "ruta", ruta: { id: "x", autoridad: "A medias" } }));
    render(<Orientador />);
    pasarAEscribir();
    await escribirYEnviar(u);
    expect((await screen.findByRole("alert")).textContent).toMatch(/No pudimos orientarle/);
    expect(screen.queryByRole("heading", { name: "Vaya a" })).toBeNull();
    expect(document.body.textContent).not.toContain("A medias");
  });

  it("400 muestra el mensaje del servidor y 500 uno genérico", async () => {
    const u = userEvent.setup();
    respuestas.push(json({ error: "El texto es muy largo" }, 400), json({ error: "traza" }, 500));
    render(<Orientador />);
    pasarAEscribir();
    await escribirYEnviar(u);
    expect((await screen.findByRole("alert")).textContent).toBe("El texto es muy largo");
    await u.click(screen.getByRole("button", { name: "Ver a dónde ir" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/No pudimos orientarle/));
    expect(document.body.textContent).not.toContain("traza");
  });

  it("un doble toque envía una sola petición", async () => {
    const u = userEvent.setup();
    respuestas.push(json(respuestaRuta()));
    render(<Orientador />);
    pasarAEscribir();
    await u.type(screen.getByLabelText(/escriba qué le pasa/i), RELATO);
    const boton = screen.getByRole("button", { name: "Ver a dónde ir" });
    await u.dblClick(boton);
    await screen.findByRole("heading", { name: "Vaya a" });
    expect(cuerpos).toHaveLength(1);
  });
});

describe("Orientador: relacionadas y privacidad (CA59, R6, R11)", () => {
  it("la consulta de la FAQ es ruta.problema, nunca el relato", async () => {
    const u = userEvent.setup();
    respuestas.push(json(respuestaRuta()));
    const relacionadas = vi.fn((c: string) => <p>FAQ para {c}</p>);
    render(<Orientador relacionadas={relacionadas} />);
    pasarAEscribir();
    await escribirYEnviar(u);
    await screen.findByText("FAQ para PROBLEMA-UNICO de prueba");
    expect(relacionadas).toHaveBeenCalledWith("PROBLEMA-UNICO de prueba");
    expect(relacionadas.mock.calls.flat().join(" ")).not.toContain("SECRETO");
  });

  it.each([
    ["urgente", respuestaRuta({ urgente: true }), /Lo que usted vive/],
    ["derivada", respuestaRuta({ derivado: true }), /Una persona puede ayudarle gratis/],
  ])("con una tarjeta %s no se monta la FAQ", async (_n, r, titulo) => {
    const u = userEvent.setup();
    respuestas.push(json(r));
    const relacionadas = vi.fn(() => <p>FAQ</p>);
    render(<Orientador relacionadas={relacionadas} />);
    pasarAEscribir();
    await escribirYEnviar(u);
    await screen.findByRole("heading", { name: titulo });
    expect(relacionadas).not.toHaveBeenCalled();
  });

  it("en 'Hable con una persona' también puede llevarse la ruta (enlace, QR, impresión y WhatsApp)", async () => {
    const u = userEvent.setup();
    respuestas.push(json(respuestaRuta({ derivado: true, ruta: { id: "orientacion_humana" } })));
    render(<Orientador />);
    pasarAEscribir();
    await escribirYEnviar(u);
    await screen.findByRole("heading", { name: /Una persona puede ayudarle gratis/ });
    expect(screen.getByRole("button", { name: "Ver código QR" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Imprimir/ })).toBeTruthy();
  });

  it("en un flujo completo no se guarda ni se registra el relato", async () => {
    const u = userEvent.setup();
    respuestas.push(json(respuestaPregunta()), json(respuestaRuta()));
    render(<Orientador />);
    pasarAEscribir();
    await escribirYEnviar(u);
    await u.type(await screen.findByLabelText(/su respuesta/i), "RESPUESTA-SECRETA");
    await u.click(screen.getByRole("button", { name: "Responder" }));
    await screen.findByRole("heading", { name: "Vaya a" });
    for (const e of almacen.escrituras) expect(["compi-preferencias", "compi-aviso-voz"]).toContain(e.clave);
    const registrado = JSON.stringify(Object.values(espias).flatMap((e) => e.mock.calls));
    expect(registrado).not.toContain("SECRETO");
    expect(window.location.href).not.toContain("SECRETO");
  });
});

describe("Orientador: sin conexión orienta con palabras clave", () => {
  it("fetch lanza TypeError: tarjeta de convivencia_vecinos con el aviso de resultado aproximado", async () => {
    const u = userEvent.setup();
    render(<Orientador />);
    pasarAEscribir();
    await escribirYEnviar(u, "el vecino pone música hasta las 3 de la mañana");
    expect((await screen.findByRole("note")).textContent).toBe(
      "Sin conexión: este resultado es aproximado. Si tiene dudas, hable con una persona.",
    );
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getAllByText(new RegExp(MATRIZ.porId("convivencia_vecinos")!.autoridad.slice(0, 12))).length).toBeGreaterThan(0);
  });

  it("sin red y con violencia: pantalla urgente con el 123", async () => {
    const u = userEvent.setup();
    render(<Orientador />);
    pasarAEscribir();
    await escribirYEnviar(u, "mi pareja me pega");
    expect((await screen.findAllByText(/123/)).length).toBeGreaterThan(0);
    expect(screen.queryByRole("note")).toBeNull();
  });

  it("sin red y un relato que no coincide: Habla con una persona, con el aviso", async () => {
    const u = userEvent.setup();
    render(<Orientador />);
    pasarAEscribir();
    await escribirYEnviar(u, "zzz qqq xxx");
    expect((await screen.findByRole("note")).textContent).toMatch(/aproximado/);
    expect(screen.getAllByText(/persona/i).length).toBeGreaterThan(0);
  });

  it("navigator.onLine en falso: no llama a la red y orienta en el teléfono", async () => {
    const u = userEvent.setup();
    Object.defineProperty(navigator, "onLine", { value: false, configurable: true });
    try {
      render(<Orientador />);
      pasarAEscribir();
      await escribirYEnviar(u, "el vecino pone música hasta las 3 de la mañana");
      await screen.findByRole("note");
      expect(vi.mocked(fetch).mock.calls.some(([url]) => String(url).startsWith("/api/orientar"))).toBe(false);
    } finally {
      Reflect.deleteProperty(navigator, "onLine");
    }
  });

  it("con red, un error 500 sigue mostrando el error y ninguna tarjeta aproximada", async () => {
    const u = userEvent.setup();
    respuestas.push(json({ error: "x" }, 500));
    render(<Orientador />);
    pasarAEscribir();
    await escribirYEnviar(u, "el vecino pone música hasta las 3 de la mañana");
    await screen.findByRole("alert");
    expect(screen.queryByRole("note")).toBeNull();
  });
});
