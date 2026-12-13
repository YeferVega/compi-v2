// @vitest-environment jsdom
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DatosSitios } from "@/domain/sitios";
import { SitiosCercanos, olvidarSitiosCargados } from "./SitiosCercanos";
import { salirRapido } from "./salir";
import { AlmacenFalso } from "../../../tests/almacen-falso";

const DATOS: DatosSitios = {
  actualizado: "2026-12-12",
  fuentes: [],
  sitios: [
    { tipo: "comisaria_familia", nombre: "Comisaría Centro", direccion: "Calle 10 # 5-20", telefono: "601 3779595", horario: "Lunes a viernes de 8 a 5", municipio: "Pasto", departamento: "Nariño", lat: 1.2136, lng: -77.2811 },
    { tipo: "comisaria_familia", nombre: "Comisaría Norte", direccion: "Carrera 30", municipio: "Pasto", departamento: "Nariño", lat: 1.24, lng: -77.28 },
    { tipo: "comisaria_familia", nombre: "Comisaría Medellín", direccion: "Calle 1", municipio: "Medellín", departamento: "Antioquia", lat: 6.2442, lng: -75.5812 },
    { tipo: "comisaria_familia", nombre: "Comisaría Leticia", direccion: "Calle 8", municipio: "Leticia", departamento: "Amazonas", lat: -4.2, lng: -69.94 },
    { tipo: "casa_justicia", nombre: "Casa de Justicia Pasto", direccion: "Calle 18", municipio: "Pasto", departamento: "Nariño", aprox: { lat: 1.21, lng: -77.28 } },
  ],
};

const getCurrentPosition = vi.fn();
let local: AlmacenFalso;
let sesion: AlmacenFalso;
let fetchFalso: ReturnType<typeof vi.fn>;

beforeEach(() => {
  olvidarSitiosCargados();
  local = new AlmacenFalso();
  sesion = new AlmacenFalso();
  vi.stubGlobal("localStorage", local);
  vi.stubGlobal("sessionStorage", sesion);
  fetchFalso = vi.fn(async () => new Response(JSON.stringify(DATOS), { status: 200 }));
  vi.stubGlobal("fetch", fetchFalso);
  getCurrentPosition.mockReset();
  Object.defineProperty(navigator, "geolocation", { value: { getCurrentPosition }, configurable: true });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const permitir = (lat: number, lng: number) =>
  getCurrentPosition.mockImplementation((ok: PositionCallback) =>
    ok({ coords: { latitude: lat, longitude: lng } } as GeolocationPosition),
  );
const negar = () =>
  getCurrentPosition.mockImplementation((_ok: PositionCallback, error: PositionErrorCallback) =>
    error({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError),
  );

describe("SitiosCercanos: dónde queda la entidad", () => {
  it("al abrir no pide la ubicación ni descarga nada", () => {
    render(<SitiosCercanos tipos={["comisaria_familia"]} />);
    expect(screen.getByRole("button", { name: /Usar mi ubicación/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Elegir departamento y municipio/ })).toBeTruthy();
    expect(getCurrentPosition).not.toHaveBeenCalled();
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it("con la ubicación permitida muestra la sede más cercana primero, con distancia, llamada y 'Cómo llegar'", async () => {
    permitir(1.2137, -77.2812);
    const u = userEvent.setup();
    render(<SitiosCercanos tipos={["comisaria_familia"]} />);
    await u.click(screen.getByRole("button", { name: /Usar mi ubicación/ }));
    const sedes = await screen.findAllByRole("listitem");
    expect(within(sedes[0]!).getByText("Comisaría Centro")).toBeTruthy();
    expect(within(sedes[0]!).getByText(/A 100 metros/)).toBeTruthy();
    expect(within(sedes[0]!).getByRole("link", { name: /601 3779595/ }).getAttribute("href")).toBe("tel:6013779595");
    expect(within(sedes[0]!).getByRole("link", { name: /Cómo llegar/ }).getAttribute("href")).toContain("destination=1.2136,-77.2811");
    expect(within(sedes[0]!).getByRole("link", { name: /Waze/ }).getAttribute("href")).toBe("https://waze.com/ul?ll=1.2136,-77.2811&navigate=yes");
    expect(within(sedes[0]!).getByText("Horario: Lunes a viernes de 8 a 5")).toBeTruthy();
    expect(getCurrentPosition.mock.calls[0]?.[2]).toMatchObject({ maximumAge: 0 });
    expect(screen.queryByText("Comisaría Medellín")).toBeNull();
  });

  it("la ubicación nunca sale del teléfono: solo se descarga el archivo de sedes, y nada se guarda", async () => {
    permitir(1.2137, -77.2812);
    const u = userEvent.setup();
    render(<SitiosCercanos tipos={["comisaria_familia"]} />);
    await u.click(screen.getByRole("button", { name: /Usar mi ubicación/ }));
    await screen.findAllByRole("listitem");
    expect(fetchFalso).toHaveBeenCalledTimes(1);
    expect(fetchFalso.mock.calls[0]?.[0]).toBe("/datos/sitios.json");
    expect(JSON.stringify(fetchFalso.mock.calls)).not.toMatch(/1\.2137|77\.2812/);
    expect(local.length).toBe(0);
    expect(sesion.length).toBe(0);
  });

  it("si niega la ubicación, aparecen las dos listas: al elegir departamento se llenan sus municipios", async () => {
    negar();
    const u = userEvent.setup();
    render(<SitiosCercanos tipos={["comisaria_familia"]} />);
    await u.click(screen.getByRole("button", { name: /Usar mi ubicación/ }));
    expect(await screen.findByText(/No tenemos permiso para usar su ubicación/)).toBeTruthy();
    const departamento = screen.getByLabelText("Departamento");
    expect(screen.queryByLabelText("Municipio")).toBeNull();
    await u.selectOptions(departamento, "Nariño");
    const municipio = screen.getByLabelText("Municipio");
    expect(within(municipio).getAllByRole("option").map((o) => o.textContent)).toEqual(["Elija un municipio", "Pasto"]);
    await u.selectOptions(municipio, "Pasto");
    expect(await screen.findByText("Comisaría Centro")).toBeTruthy();
    expect(screen.getByText("Comisaría Norte")).toBeTruthy();
  });

  it("si el teléfono nunca responde con la ubicación, a los 10 s aparecen las listas", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      getCurrentPosition.mockImplementation(() => {}); // nunca llama de vuelta
      const u = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<SitiosCercanos tipos={["comisaria_familia"]} />);
      await u.click(screen.getByRole("button", { name: /Usar mi ubicación/ }));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(12_000);
      });
      expect(screen.getByText(/No pudimos saber dónde está/)).toBeTruthy();
      expect(screen.getByLabelText("Departamento")).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it("en un municipio sin sedes de ese tipo lo dice y ofrece buscar en el mapa", async () => {
    const u = userEvent.setup();
    render(<SitiosCercanos tipos={["casa_justicia"]} />);
    await u.click(screen.getByRole("button", { name: /Elegir departamento y municipio/ }));
    await u.selectOptions(await screen.findByLabelText("Departamento"), "Amazonas");
    await u.selectOptions(screen.getByLabelText("Municipio"), "Leticia");
    expect(await screen.findByText(/No tenemos casas de justicia registradas en Leticia/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Buscar casas de justicia en Google Maps/ })).toBeTruthy();
  });

  it("si el archivo de sedes llega dañado, lo dice en vez de romper la pantalla", async () => {
    fetchFalso.mockImplementationOnce(async () => new Response(JSON.stringify({ hola: 1 }), { status: 200 }));
    const u = userEvent.setup();
    render(<SitiosCercanos tipos={["comisaria_familia"]} />);
    await u.click(screen.getByRole("button", { name: /Elegir departamento y municipio/ }));
    expect(await screen.findByText(/No pudimos cargar las sedes/)).toBeTruthy();
  });

  it("para una entidad sin datos propios ofrece buscarla en Google Maps en el municipio elegido", async () => {
    const u = userEvent.setup();
    render(<SitiosCercanos tipos={["fiscalia"]} />);
    await u.click(screen.getByRole("button", { name: /Elegir departamento y municipio/ }));
    await u.selectOptions(await screen.findByLabelText("Departamento"), "Nariño");
    await u.selectOptions(screen.getByLabelText("Municipio"), "Pasto");
    const enlace = await screen.findByRole("link", { name: /Buscar salas de denuncia de la Fiscalía/ });
    expect(decodeURIComponent(enlace.getAttribute("href") ?? "")).toContain("Pasto, Nariño");
  });

  it("si no carga el archivo de sedes, lo dice y deja intentar de nuevo", async () => {
    fetchFalso.mockImplementationOnce(async () => new Response("", { status: 500 }));
    const u = userEvent.setup();
    render(<SitiosCercanos tipos={["comisaria_familia"]} />);
    await u.click(screen.getByRole("button", { name: /Elegir departamento y municipio/ }));
    expect(await screen.findByText(/No pudimos cargar las sedes/)).toBeTruthy();
    await u.click(screen.getByRole("button", { name: /Elegir departamento y municipio/ }));
    expect(await screen.findByLabelText("Departamento")).toBeTruthy();
  });

  it("la salida rápida borra la ubicación y el municipio elegido", async () => {
    permitir(1.2137, -77.2812);
    const u = userEvent.setup();
    render(<SitiosCercanos tipos={["comisaria_familia"]} />);
    await u.click(screen.getByRole("button", { name: /Usar mi ubicación/ }));
    await screen.findByText("Comisaría Centro");
    act(() => salirRapido({ cubrir: () => {}, reemplazar: () => {} }));
    expect(screen.queryByText("Comisaría Centro")).toBeNull();
    expect(screen.getByRole("button", { name: /Usar mi ubicación/ })).toBeTruthy();
  });
});
