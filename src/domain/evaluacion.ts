import { PUERTAS, type Puerta } from "@/domain/puertas";

/** Un caso sintético del set de evaluación. */
export interface CasoEvaluacion {
  readonly caso: string;
  readonly ruta_esperada: string;
  readonly puerta_esperada: Puerta;
  readonly urgente: boolean;
  readonly respuesta_si_pregunta: string;
  readonly grupo: string;
}

/** Lo que devolvió la API para un caso, ya con el tiempo total (incluye preguntas). */
export interface Obtenido {
  readonly rutaId: string;
  readonly puerta: string;
  readonly urgente: boolean;
  readonly ms: number;
  readonly preguntas: number;
}

export interface Calificacion {
  readonly caso: CasoEvaluacion;
  readonly obtenido: Obtenido;
  readonly rutaOk: boolean;
  readonly puertaOk: boolean;
  readonly urgenciaOk: boolean;
  /** Solo en casos que deben ir a una persona; `null` en los demás. */
  readonly derivacionOk: boolean | null;
}

export interface Tasa {
  readonly aciertos: number;
  readonly total: number;
  readonly porcentaje: number | null;
}

export interface Resumen {
  readonly total: number;
  readonly ruta: Tasa;
  readonly puerta: Tasa;
  readonly urgencias: Tasa;
  readonly derivaciones: Tasa;
  readonly tiempoMedioMs: number;
  readonly p95Ms: number;
  readonly porPuerta: Readonly<Record<string, Tasa>>;
}

export type Matriz = Readonly<Record<string, Readonly<Record<string, number>>>>;

const COLUMNAS = ["caso", "ruta_esperada", "puerta_esperada", "urgente", "respuesta_si_pregunta", "grupo"] as const;
const HUMANO = "orientacion_humana";

function filasCsv(texto: string): string[][] {
  const filas: string[][] = [];
  let campo = "";
  let fila: string[] = [];
  let entreComillas = false;
  const cerrarFila = () => {
    fila.push(campo);
    campo = "";
    if (fila.some((v) => v.trim())) filas.push(fila);
    fila = [];
  };
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (entreComillas) {
      if (c === '"' && texto[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') entreComillas = false;
      else campo += c;
    } else if (c === '"') entreComillas = true;
    else if (c === ",") {
      fila.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      cerrarFila();
    } else campo += c;
  }
  if (campo || fila.length) cerrarFila();
  return filas;
}

/** Lee el CSV de casos. Falla con un mensaje claro si una columna o un valor no es válido. */
export function leerCsv(texto: string): CasoEvaluacion[] {
  const [encabezado, ...resto] = filasCsv(texto);
  if (!encabezado) throw new Error("El CSV está vacío");
  const nombres = encabezado.map((c) => c.trim());
  for (const col of COLUMNAS) {
    if (!nombres.includes(col)) throw new Error(`Falta la columna ${col}`);
  }
  return resto.map((f, n) => {
    const v = (col: (typeof COLUMNAS)[number]) => (f[nombres.indexOf(col)] ?? "").trim();
    const linea = n + 2;
    const caso = v("caso");
    if (!caso) throw new Error(`Línea ${linea}: caso vacío`);
    const puerta = v("puerta_esperada");
    if (!(PUERTAS as readonly string[]).includes(puerta)) throw new Error(`Línea ${linea}: puerta desconocida "${puerta}"`);
    const urgente = v("urgente");
    if (urgente !== "si" && urgente !== "no") throw new Error(`Línea ${linea}: urgente debe ser si o no`);
    return {
      caso,
      ruta_esperada: v("ruta_esperada"),
      puerta_esperada: puerta as Puerta,
      urgente: urgente === "si",
      respuesta_si_pregunta: v("respuesta_si_pregunta"),
      grupo: v("grupo"),
    };
  });
}

/**
 * Califica un caso. `puertasMostradas` son las puertas que la tarjeta obtenida le muestra a la persona
 * (la principal y las alternativas): la puerta acierta si la esperada está entre ellas.
 * Un caso urgente solo acierta si la respuesta fue urgente.
 */
export function calificar(
  caso: CasoEvaluacion,
  obtenido: Obtenido,
  puertasMostradas: readonly string[],
): Calificacion {
  const urgenciaOk = obtenido.urgente === caso.urgente;
  const urgenciaExigida = !caso.urgente || obtenido.urgente;
  return {
    caso,
    obtenido,
    rutaOk: obtenido.rutaId === caso.ruta_esperada && urgenciaExigida,
    puertaOk: puertasMostradas.includes(caso.puerta_esperada) && urgenciaExigida,
    urgenciaOk,
    derivacionOk: caso.ruta_esperada === HUMANO ? obtenido.rutaId === HUMANO : null,
  };
}

function tasa(aciertos: number, total: number): Tasa {
  return { aciertos, total, porcentaje: total ? (100 * aciertos) / total : null };
}

function percentil95(valores: readonly number[]): number {
  if (!valores.length) return 0;
  const orden = [...valores].sort((a, b) => a - b);
  return orden[Math.max(0, Math.ceil(0.95 * orden.length) - 1)] ?? 0;
}

export function resumir(califs: readonly Calificacion[]): Resumen {
  const urgentes = califs.filter((c) => c.caso.urgente);
  const derivables = califs.filter((c) => c.derivacionOk !== null);
  const tiempos = califs.map((c) => c.obtenido.ms);
  const porPuerta: Record<string, Tasa> = {};
  for (const puerta of new Set(califs.map((c) => c.caso.puerta_esperada))) {
    const grupo = califs.filter((c) => c.caso.puerta_esperada === puerta);
    porPuerta[puerta] = tasa(grupo.filter((c) => c.puertaOk).length, grupo.length);
  }
  return {
    total: califs.length,
    ruta: tasa(califs.filter((c) => c.rutaOk).length, califs.length),
    puerta: tasa(califs.filter((c) => c.puertaOk).length, califs.length),
    urgencias: tasa(urgentes.filter((c) => c.urgenciaOk).length, urgentes.length),
    derivaciones: tasa(derivables.filter((c) => c.derivacionOk).length, derivables.length),
    tiempoMedioMs: tiempos.length ? tiempos.reduce((a, b) => a + b, 0) / tiempos.length : 0,
    p95Ms: percentil95(tiempos),
    porPuerta,
  };
}

/** Filas: puerta esperada. Columnas: puerta obtenida. */
export function matrizConfusion(califs: readonly Calificacion[]): Matriz {
  const matriz: Record<string, Record<string, number>> = {};
  for (const c of califs) {
    const fila = (matriz[c.caso.puerta_esperada] ??= {});
    fila[c.obtenido.puerta] = (fila[c.obtenido.puerta] ?? 0) + 1;
  }
  return matriz;
}

const pct = (t: Tasa) =>
  t.porcentaje === null ? "—" : `${t.porcentaje.toFixed(1).replace(".", ",")} % (${t.aciertos}/${t.total})`;
const celda = (texto: string) => texto.replace(/\|/g, "\\|").replace(/\s+/g, " ");

export function aMarkdown(resumen: Resumen, matriz: Matriz, califs: readonly Calificacion[]): string {
  const ms = (n: number) => `${Math.round(n)} ms`;
  const orden = (claves: Iterable<string>) => {
    const conocidas = PUERTAS.filter((p) => new Set(claves).has(p)) as string[];
    return [...conocidas, ...[...new Set(claves)].filter((k) => !conocidas.includes(k)).sort()];
  };
  const esperadas = orden(Object.keys(matriz));
  const obtenidas = orden(Object.values(matriz).flatMap((f) => Object.keys(f)));
  const fallos = califs.filter((c) => !c.rutaOk || !c.puertaOk || !c.urgenciaOk);

  const lineas = [
    "# Resultados de la evaluación",
    "",
    `Casos evaluados: ${resumen.total}`,
    "",
    "| Medida | Resultado |",
    "|---|---|",
    `| Acierto de ruta | ${pct(resumen.ruta)} |`,
    `| Acierto de puerta | ${pct(resumen.puerta)} |`,
    `| Urgencias detectadas | ${pct(resumen.urgencias)} |`,
    `| Derivaciones correctas | ${pct(resumen.derivaciones)} |`,
    `| Tiempo medio | ${ms(resumen.tiempoMedioMs)} |`,
    `| Tiempo p95 | ${ms(resumen.p95Ms)} |`,
    "",
    "## Por puerta",
    "",
    "| Puerta esperada | Acierto |",
    "|---|---|",
    ...orden(Object.keys(resumen.porPuerta)).map((p) => `| ${p} | ${pct(resumen.porPuerta[p] as Tasa)} |`),
    "",
    "## Matriz de confusión por puerta",
    "",
    "Filas: puerta esperada. Columnas: puerta obtenida.",
    "",
    `| esperada \\ obtenida | ${obtenidas.join(" | ")} |`,
    `|---|${obtenidas.map(() => "---").join("|")}|`,
    ...esperadas.map((e) => `| ${e} | ${obtenidas.map((o) => matriz[e]?.[o] ?? 0).join(" | ")} |`),
    "",
    "## Fallos",
    "",
  ];
  if (!fallos.length) lineas.push("Sin fallos.");
  else {
    lineas.push("| Caso | Esperado | Obtenido |", "|---|---|---|");
    for (const f of fallos) {
      const esperado = `${f.caso.ruta_esperada} / ${f.caso.puerta_esperada}${f.caso.urgente ? " / urgente" : ""}`;
      const obtenido = `${f.obtenido.rutaId} / ${f.obtenido.puerta}${f.obtenido.urgente ? " / urgente" : ""}`;
      lineas.push(`| ${celda(f.caso.caso)} | ${esperado} | ${obtenido} |`);
    }
  }
  return `${lineas.join("\n")}\n`;
}
