// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Orientador } from "@/components/Orientador";
import { AlmacenFalso } from "../../../tests/almacen-falso";
import { respuestaPregunta } from "../../../tests/respuestas-falsas";
import { pasarAEscribir } from "../../../tests/escribir";

let siguientes: Array<() => Response>;
let getUserMedia: ReturnType<typeof vi.fn>;
const json = (c: unknown) => () => new Response(JSON.stringify(c), { status: 200 });

beforeEach(() => {
  vi.stubGlobal("localStorage", new AlmacenFalso());
  siguientes = [];
  getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [] });
  Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia }, configurable: true });
  vi.stubGlobal("MediaRecorder", class { static isTypeSupported = () => true });
  vi.stubGlobal("fetch", vi.fn(async () => (siguientes.shift() ?? (() => { throw new TypeError("x"); }))()));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function aLaPregunta(u: ReturnType<typeof userEvent.setup>, texto = "Me deben plata") {
  siguientes.push(json(respuestaPregunta()));
  await u.type(screen.getByLabelText(/escriba qué le pasa/i), texto);
  await u.click(screen.getByRole("button", { name: "Ver a dónde ir" }));
  return screen.findByRole("heading", { level: 1, name: /PREGUNTA-UNICA/ });
}

describe("Pantalla de pregunta (CA55, CA76, CA80)", () => {
  it("CA55: la pregunta es el h1 con el foco y dice 'Pregunta 1 de máximo 2', luego 'Pregunta 2'", async () => {
    const u = userEvent.setup();
    render(<Orientador />);
    pasarAEscribir();
    const h1 = await aLaPregunta(u);
    expect(document.activeElement).toBe(h1);
    expect(screen.getByText("Pregunta 1 de máximo 2.")).toBeTruthy();
    siguientes.push(json(respuestaPregunta("¿Segunda?")));
    await u.click(screen.getByRole("button", { name: "No sé" }));
    await screen.findByRole("heading", { level: 1, name: "¿Segunda?" });
    expect(screen.getByText("Pregunta 2 de máximo 2.")).toBeTruthy();
  });

  it("CA80: el único botón de opción es 'No sé'; Responder solo se activa con texto", async () => {
    const u = userEvent.setup();
    render(<Orientador />);
    pasarAEscribir();
    await aLaPregunta(u);
    const main = screen.getByRole("main");
    const nombres = within(main).getAllByRole("button").map((b) => b.textContent);
    expect(nombres.filter((n) => n === "No sé")).toHaveLength(1);
    expect(nombres.filter((n) => !/Hablar|No sé/.test(n ?? ""))).toEqual([]);
    const responder = screen.getByRole("button", { name: "Responder" }) as HTMLButtonElement;
    expect(responder.disabled).toBe(true);
    await u.type(screen.getByLabelText(/su respuesta/i), "sí hay contrato");
    expect(responder.disabled).toBe(false);
  });

  it("escribir la respuesta la envía con 'Responder' y vacía el campo", async () => {
    const u = userEvent.setup();
    render(<Orientador />);
    pasarAEscribir();
    await aLaPregunta(u);
    siguientes.push(json(respuestaPregunta("¿Segunda?")));
    await u.type(screen.getByLabelText(/su respuesta/i), "sí hay contrato");
    await u.click(screen.getByRole("button", { name: "Responder" }));
    await screen.findByRole("heading", { level: 1, name: "¿Segunda?" });
    expect((screen.getByLabelText(/su respuesta/i) as HTMLTextAreaElement).value).toBe("");
  });

  it("CA76: sin consentimiento guardado, 'Hablar' muestra el aviso y no llama a getUserMedia", async () => {
    const u = userEvent.setup();
    render(<Orientador />);
    pasarAEscribir();
    await aLaPregunta(u);
    await u.click(screen.getByRole("button", { name: /hablar/i }));
    await screen.findByRole("heading", { name: "Antes de hablar" });
    expect(getUserMedia).not.toHaveBeenCalled();
  });
});
