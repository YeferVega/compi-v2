import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AVISO_ORIENTACION } from "@/components/contenido-fijo";
import { GuardarRuta } from "@/components/cartilla/GuardarRuta";
import { claseBoton } from "@/components/cartilla/boton";
import { codigoDeRuta, rutaDeCodigo, todosLosCodigos } from "@/domain/codigos-ruta";
import { MATRIZ } from "@/domain/matriz";
import "../../imprimir.css";

// Título fijo y sin indexar: quien ve la pestaña no debe saber de qué trata la ruta.
export const metadata: Metadata = { title: "Compi", robots: { index: false, follow: false } };

// Las 8 páginas se prerenderizan; abrir una (p. ej. para imprimir) puede esperar el render
// en lugar de exigir una navegación instantánea con Suspense.
export const instant = false;

export function generateStaticParams() {
  return todosLosCodigos().map((codigo) => ({ codigo }));
}

export default async function PaginaRuta({ params }: PageProps<"/r/[codigo]">) {
  const { codigo } = await params;
  const id = rutaDeCodigo(codigo);
  const ruta = id ? MATRIZ.porId(id) : undefined;
  if (!ruta || codigoDeRuta(ruta.id) !== codigo) notFound();

  return (
    <main id="contenido" className="hoja-ruta mx-auto w-full max-w-xl px-5 py-8">
      <article aria-labelledby="ruta-titulo">
        <h2 className="font-bold text-suave">Vaya a</h2>
        <h1 id="ruta-titulo" className="text-titulo leading-tight font-extrabold text-balance">
          {ruta.autoridad}
        </h1>
        <p className="mt-2 font-bold">{ruta.costo}</p>

        <section className="mt-6 rounded-md border-2 border-tinta p-4">
          <h2 className="font-extrabold">Qué hacer</h2>
          <ol className="mt-2 flex list-decimal flex-col gap-2 pl-6">
            {ruta.pasos.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
          {ruta.documentos.length > 0 && (
            <>
              <h2 className="mt-4 font-extrabold">Qué llevar</h2>
              <ul className="mt-2 flex list-disc flex-col gap-1 pl-6">
                {ruta.documentos.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </>
          )}
        </section>

        {ruta.normas.length > 0 && (
          <section className="mt-5">
            <h2 className="font-extrabold">Normas</h2>
            <ul className="mt-2 flex flex-col gap-1">
              {ruta.normas.map((n) => (
                <li key={n.cita}>
                  {n.url ? (
                    <a href={n.url} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4">
                      {n.cita}
                    </a>
                  ) : (
                    <span>{n.cita}</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {ruta.fecha_revision && <p className="mt-4 text-suave">Revisado el {ruta.fecha_revision}.</p>}
        <p className="mt-4 text-suave">{AVISO_ORIENTACION}</p>
      </article>

      <div className="no-imprimir mt-8 flex flex-col gap-3">
        <GuardarRuta
          discreto={ruta.urgente}
          ruta={{
            id: ruta.id,
            autoridad: ruta.autoridad,
            puerta: ruta.puerta,
            pasos: ruta.pasos,
            documentos: ruta.documentos,
            costo: ruta.costo,
          }}
        />
        <Link href="/" className={claseBoton({ variante: "contorno" })}>
          Consultar otro problema
        </Link>
      </div>
    </main>
  );
}
