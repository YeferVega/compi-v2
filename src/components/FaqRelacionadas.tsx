"use client";
import { useEffect, useState } from "react";
import Markdown from "react-markdown";
import type { Coincidencia, ItemPublico } from "@/domain/faq/match";

/** Solo https: cualquier otro esquema (javascript:, http:, data:) se descarta. */
function soloHttps(url: string): string {
  try {
    return new URL(url).protocol === "https:" ? url : "";
  } catch {
    return "";
  }
}

function fechaLarga(iso: string): string {
  return new Intl.DateTimeFormat("es-CO", { dateStyle: "long", timeZone: "America/Bogota" }).format(new Date(iso));
}

function esCoincidencia(valor: unknown): valor is Coincidencia {
  const v = valor as { mejor?: { fuente_url?: unknown; titulo?: unknown }; alternativas?: unknown } | null;
  return (
    typeof v?.mejor?.titulo === "string" && typeof v.mejor.fuente_url === "string" && Array.isArray(v.alternativas)
  );
}

function Fuente({ item }: { item: ItemPublico }) {
  const href = soloHttps(item.fuente_url);
  return (
    <p className="text-sm text-neutral-600">
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="underline">
          Ver en LegalApp
        </a>
      ) : null}
      {href ? " · " : ""}Actualizado en la fuente el {fechaLarga(item.fecha_captura)}
    </p>
  );
}

/**
 * "Información relacionada de LegalApp" bajo la tarjeta de la ruta (R10, R11).
 * Es un complemento: ante cualquier fallo o sin coincidencia no pinta nada.
 * `consulta` es texto de la matriz (`ruta.problema`), nunca lo que dijo la persona (R6).
 */
export function FaqRelacionadas({ consulta }: { consulta: string }) {
  // Se guarda con la consulta que la originó: si la consulta cambia, la anterior deja de mostrarse.
  const [resultado, setResultado] = useState<{ q: string; coincidencia: Coincidencia | null } | null>(null);

  useEffect(() => {
    const q = consulta.trim();
    if (!q) return;
    const control = new AbortController();
    fetch(`/api/faq?q=${encodeURIComponent(q)}`, { signal: control.signal })
      .then(async (r) => {
        if (!r.ok) return null;
        const cuerpo = (await r.json()) as { coincidencia?: unknown };
        return esCoincidencia(cuerpo.coincidencia) ? cuerpo.coincidencia : null;
      })
      .then((c) => {
        if (!control.signal.aborted) setResultado({ q, coincidencia: c });
      })
      .catch(() => {});
    return () => control.abort();
  }, [consulta]);

  const coincidencia = resultado?.q === consulta.trim() ? resultado.coincidencia : null;
  if (!coincidencia) return null;
  const { mejor, alternativas } = coincidencia;

  return (
    <section aria-labelledby="faq-titulo" className="mt-6 rounded-lg border border-neutral-300 p-4">
      <h2 id="faq-titulo" className="text-lg font-semibold">
        Información relacionada de LegalApp
      </h2>
      <h3 className="mt-2 font-medium">{mejor.titulo}</h3>
      <div className="mt-1 space-y-2">
        <Markdown
          skipHtml
          disallowedElements={["img"]}
          urlTransform={soloHttps}
          components={{
            a: ({ href, children }) =>
              href ? (
                <a href={href} target="_blank" rel="noopener noreferrer" className="underline">
                  {children}
                </a>
              ) : (
                <span>{children}</span>
              ),
          }}
        >
          {mejor.respuesta_md}
        </Markdown>
      </div>
      <Fuente item={mejor} />
      {alternativas.length > 0 && (
        <div className="mt-3">
          <h3 className="font-medium">Otras consultas parecidas</h3>
          <ul className="mt-1 list-disc pl-5">
            {alternativas.map((a) => {
              const href = soloHttps(a.fuente_url);
              return (
                <li key={a.fuente_url}>
                  {href ? (
                    <a href={href} target="_blank" rel="noopener noreferrer" className="underline">
                      {a.titulo}
                    </a>
                  ) : (
                    a.titulo
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
