import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(process.cwd(), "src");

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const ruta = join(dir, n);
    return statSync(ruta).isDirectory() ? archivos(ruta) : [ruta];
  });
}

const rel = (f: string) => relative(SRC, f).replaceAll("\\", "/");
const importaciones = (f: string) =>
  [...readFileSync(f, "utf8").matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map((m) => m[1] ?? "");

/** Módulos que deciden la ruta o hablan con Claude: LegalApp no puede llegar a ellos. */
const PROTEGIDOS = (f: string) => {
  const r = rel(f);
  return (
    !r.endsWith(".test.ts") &&
    (/^domain\/orientar[^/]*\.ts$/.test(r) || /^server\/ia[^/]*\.ts$/.test(r) || /^server\/orientacion[^/]*\.ts$/.test(r) ||
      /^server\/clasificador-claude\.ts$/.test(r))
  );
};
const PROHIBIDO = /(^|\/)(faq|contenido|contenido-pg|faq-pg|db|db-ingesta|schema)(\/|$)/;

describe("CA41: LegalApp no llega al prompt ni a ruta_id", () => {
  const protegidos = archivos(SRC).filter(PROTEGIDOS);

  it("hay módulos protegidos que revisar", () => {
    expect(protegidos.map(rel)).toEqual(expect.arrayContaining(["domain/orientar.ts", "server/ia.ts", "server/orientacion.ts"]));
  });

  it("no importan faq, contenido ni db", () => {
    for (const f of protegidos) {
      const malas = importaciones(f).filter((i) => PROHIBIDO.test(i));
      expect(malas, rel(f)).toEqual([]);
    }
  });
});
