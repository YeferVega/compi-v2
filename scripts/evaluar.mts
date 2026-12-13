import { readFile, writeFile } from "node:fs/promises";
import { setTimeout as esperar } from "node:timers/promises";
import { z } from "zod";
import {
  aMarkdown,
  calificar,
  leerCsv,
  matrizConfusion,
  resumir,
  type Calificacion,
  type CasoEvaluacion,
} from "../src/domain/evaluacion.ts";

const MAX_PREGUNTAS = 2;
const MAX_REINTENTOS_429 = 3;
const ESPERA_429_MS = 20_000;
/**
 * La API admite 15 orientaciones por minuto por IP; pasado el límite responde por palabras clave
 * (modo "respaldo") sin avisar con 429. Se espacian las llamadas para medir siempre a Claude.
 */
const PAUSA_ENTRE_LLAMADAS_MS = 4_500;

const [base = "http://localhost:3000", archivo = "evaluacion/casos.csv"] = process.argv.slice(2);
const salida = (texto: string) => process.stdout.write(`${texto}\n`);

const Respuesta = z.union([
  z.object({ tipo: z.literal("pregunta"), pregunta: z.string() }),
  z.object({
    tipo: z.literal("ruta"),
    ruta: z.object({ id: z.string(), puerta: z.string(), puertas_alternativas: z.array(z.string()).default([]) }),
    urgente: z.boolean(),
    modo: z.string().optional(),
  }),
]);


/** Una llamada a la API. La espera por límite de consultas (429) no cuenta en el tiempo. */
async function llamar(cuerpo: unknown): Promise<{ datos: z.infer<typeof Respuesta>; ms: number }> {
  let ms = 0;
  for (let reintento = 0; ; reintento++) {
    await esperar(PAUSA_ENTRE_LLAMADAS_MS);
    const inicio = performance.now();
    const res = await fetch(new URL("/api/orientar", base), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(50_000),
    });
    if (res.status === 429 && reintento < MAX_REINTENTOS_429) {
      await res.body?.cancel();
      salida(`Límite de consultas. Pausa de ${ESPERA_429_MS / 1000} s (no cuenta en el tiempo).`);
      await esperar(ESPERA_429_MS);
      continue;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const datos = Respuesta.parse(await res.json());
    ms += performance.now() - inicio;
    return { datos, ms };
  }
}

let sinClaude = 0;

async function evaluar(caso: CasoEvaluacion): Promise<Calificacion> {
  const respuestas: { pregunta: string; respuesta: string }[] = [];
  let total = 0;
  for (;;) {
    const { datos, ms } = await llamar({ texto: caso.caso, respuestas });
    total += ms;
    if (datos.tipo === "ruta") {
      const obtenido = {
        rutaId: datos.ruta.id,
        puerta: datos.ruta.puerta,
        urgente: datos.urgente,
        ms: total,
        preguntas: respuestas.length,
      };
      if (datos.modo !== undefined && datos.modo !== "ia") sinClaude++;
      // Puertas que la tarjeta le muestra a la persona: la principal y las alternativas.
      return calificar(caso, obtenido, [datos.ruta.puerta, ...datos.ruta.puertas_alternativas]);
    }
    if (respuestas.length >= MAX_PREGUNTAS) throw new Error("La API siguió preguntando después de 2 respuestas");
    respuestas.push({ pregunta: datos.pregunta, respuesta: caso.respuesta_si_pregunta || "No sé" });
  }
}

const casos = leerCsv(await readFile(archivo, "utf8"));
if (!casos.length) throw new Error("Sin casos para evaluar");
salida(`Evaluando ${casos.length} casos contra ${base}`);

const califs: Calificacion[] = [];
let errores = 0;
for (const [n, caso] of casos.entries()) {
  try {
    const c = await evaluar(caso);
    califs.push(c);
    salida(`${n + 1}. ${c.rutaOk && c.puertaOk && c.urgenciaOk ? "OK" : "FALLA"} · ${c.obtenido.rutaId} · ${Math.round(c.obtenido.ms)} ms`);
  } catch (e) {
    errores++;
    // Solo el tipo de error: nunca el texto del caso.
    process.stderr.write(`ERROR en el caso ${n + 1}: ${e instanceof Error ? e.message : "desconocido"}\n`);
  }
}

const resumen = resumir(califs);
await writeFile("evaluacion/resultados.md", aMarkdown(resumen, matrizConfusion(califs), califs), "utf8");

const p = (t: { aciertos: number; total: number; porcentaje: number | null }) =>
  t.porcentaje === null ? "—" : `${t.porcentaje.toFixed(1)} % (${t.aciertos}/${t.total})`;
salida(`
Ruta: ${p(resumen.ruta)}
Puerta: ${p(resumen.puerta)}
Urgencias: ${p(resumen.urgencias)}
Derivaciones: ${p(resumen.derivaciones)}
Tiempo medio: ${Math.round(resumen.tiempoMedioMs)} ms · p95: ${Math.round(resumen.p95Ms)} ms
Errores: ${errores}
Respuestas sin Claude (palabras clave): ${sinClaude}
Informe: evaluacion/resultados.md`);
if (sinClaude) salida("AVISO: hubo respuestas sin Claude; el resultado no mide a la IA.");
if (errores || sinClaude || resumen.urgencias.aciertos !== resumen.urgencias.total) process.exitCode = 1;
