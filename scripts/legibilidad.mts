/**
 * Mide qué tan fácil de leer es cada ruta de la matriz y el aviso de voz (R12).
 *
 *   npm run legibilidad
 *
 * Por texto: índice INFLESZ de lo que ve la persona, oraciones de más de 15 palabras
 * (advertencia) y de más de 25 (incumple) y palabras difíciles. Las citas de normas no se
 * miden. Sale con código 1 si algún texto incumple. Las plantillas se suman en T5.4.
 */
import { readFile } from "node:fs/promises";
import { AVISO_VOZ } from "../src/components/contenido-fijo.ts";
import { INFLESZ_META, MAX_PALABRAS, cumpleMeta, medir } from "../src/domain/legibilidad.ts";

type Item = Record<string, unknown> & { id: string };

// Cada elemento de una lista cuenta como una oración.
const oracion = (x: string) => x.replace(/[.\s]*$/, ".");
const lista = (item: Item, campo: string) => ((item[campo] as string[] | undefined) ?? []).map(oracion);

const rutas = JSON.parse(await readFile("src/data/rutas.json", "utf8")) as Item[];

/** Lo que la persona lee en pantalla, por ruta y el aviso de voz. */
const textos: [string, string[]][] = [
  ...rutas.map((r): [string, string[]] => [
    r.id,
    [
      ...["autoridad", "costo", "por_que", "conciliacion_texto"].map((c) => String(r[c] ?? "")),
      ...["pasos", "documentos", "alternativas", "explicacion"].flatMap((c) => lista(r, c)),
    ],
  ]),
  ["aviso de voz", [AVISO_VOZ.linea, AVISO_VOZ.texto]],
];

let fallas = 0;

for (const [id, partes] of textos) {
  const m = medir(partes.filter(Boolean).join("\n"));
  const ok = cumpleMeta(m);
  if (!ok) fallas++;

  console.log(
    `\n${ok ? "✓" : "✗"} ${id}: INFLESZ ${m.inflesz} (${m.nivel}) · ${m.palabrasPorOracion.toFixed(1)} palabras por oración`,
  );
  for (const o of m.oracionesLargas) {
    console.log(`   ${o.palabras > MAX_PALABRAS ? "✗" : "·"} ${o.palabras} palabras: ${o.texto}`);
  }
  for (const d of m.dificiles) {
    console.log(`   · "${d.termino}": explíquelo o use "${d.sugerencia}"`);
  }
}

console.log(
  `\nMeta: INFLESZ ${INFLESZ_META} o más ("bastante fácil") y ninguna oración de más de ${MAX_PALABRAS} palabras.`,
);
console.log(fallas ? `${fallas} texto(s) por revisar.` : "Todos los textos cumplen la meta.");
process.exitCode = fallas ? 1 : 0;
