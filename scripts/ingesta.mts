/**
 * Ingesta de LegalApp (MinJusticia) → Postgres. Solo en lote, nunca dentro de una petición.
 *
 *   npm run ingesta                      # prueba: captura y muestra el resumen, NO escribe
 *   npm run ingesta -- --max-tramites=20 # prueba acotada (cada trámite gasta créditos de Firecrawl)
 *   npm run ingesta -- --sin-base        # prueba sin leer la base (todo cuenta como nuevo)
 *   npm run ingesta -- --escribir        # escribe (upsert idempotente; nunca borra)
 *
 * Requiere FIRECRAWL_API_KEY; para comparar o escribir, DATABASE_URL_INGESTA (usuario con el rol compi_ingesta).
 */
import { createHash } from "node:crypto";
import nextEnv from "@next/env";
import type { ContenidoRepositorio, FuenteContenido } from "@/domain/contenido";
import { ingerir } from "@/domain/ingesta/ingerir";
import { crearContenidoPg } from "@/server/contenido-pg";
import { dbIngesta } from "@/server/db-ingesta";
import { tipoDeError } from "@/server/errores";
import { clienteFirecrawl, fuenteLegalApp } from "@/server/firecrawl";

nextEnv.loadEnvConfig(process.cwd());

const args = process.argv.slice(2);
const escribir = args.includes("--escribir");
/** Tope duro: cada trámite es una página (créditos de Firecrawl). */
const TOPE_TRAMITES = 1000;
const maxTramites = Math.min(Number(/--max-tramites=(\d+)/.exec(args.join(" "))?.[1] ?? 600), TOPE_TRAMITES);

const apiKey = process.env.FIRECRAWL_API_KEY;
if (!apiKey) {
  console.error("Falta FIRECRAWL_API_KEY.");
  process.exit(1);
}

const hayBase = !args.includes("--sin-base") && Boolean(process.env.DATABASE_URL_INGESTA);
if (escribir && !hayBase) {
  console.error("Para --escribir hace falta DATABASE_URL_INGESTA.");
  process.exit(1);
}

/** Sin base, la prueba compara contra un repositorio vacío: todo sale como "nuevo". */
const repositorioVacio: ContenidoRepositorio = { hashes: async () => new Map(), guardar: async () => {} };

try {
  // Se guardan los motivos de fallo (códigos, no contenido) para mostrarlos al final.
  const legalApp = fuenteLegalApp(clienteFirecrawl(apiKey), { maxTramites });
  let motivos: Readonly<Record<string, number>> = {};
  const fuente: FuenteContenido = {
    async capturar() {
      const captura = await legalApp.capturar();
      motivos = captura.motivos ?? {};
      return captura;
    },
  };
  const resultado = await ingerir(
    {
      fuente,
      repositorio: hayBase ? crearContenidoPg(dbIngesta()) : repositorioVacio,
      reloj: () => new Date(),
      hashear: (texto) => createHash("sha256").update(texto).digest("hex"),
    },
    { escribir },
  );

  if (Object.keys(motivos).length > 0) console.log("Motivos de fallo:", motivos);
  if (!resultado.ok) {
    console.error(
      resultado.error === "pocos_items"
        ? `Abortado sin escribir: ${resultado.encontrados} ítems válidos (mínimo ${resultado.minimo}). ¿Cambió el sitio?`
        : resultado.error === "muchos_fallos"
          ? `Abortado sin escribir: fallaron ${resultado.fallos} de ${resultado.intentos} páginas. ¿Cambió el formato del sitio?`
          : `Abortado sin escribir: captura incompleta (${resultado.motivo}). Reintente más tarde o revise el sitio.`,
    );
    process.exit(2);
  }
  console.log(escribir ? "Ingesta escrita." : `Prueba (no escribe)${hayBase ? "" : " sin base: todo cuenta como nuevo"}.`);
  console.table(resultado.resumen);
  const { ausentes, iguales, cambiados } = resultado.resumen;
  const guardados = ausentes + iguales + cambiados;
  if (guardados > 0 && ausentes / guardados > 0.2) {
    console.warn(`Atención: ${ausentes} de ${guardados} ítems guardados ya no aparecen en el sitio (no se borran). Revíselo.`);
  }
} catch (error) {
  // Solo el tipo de error: nunca URLs de conexión ni claves.
  console.error(`La ingesta falló: ${tipoDeError(error)}`);
  process.exit(1);
}
