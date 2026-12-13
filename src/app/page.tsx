import { BarraAccesibilidad } from "@/components/BarraAccesibilidad";
import { Orientador } from "@/components/Orientador";

export default function Inicio() {
  return (
    <>
      <header className="banda-azul">
        <div className="contenedor flex flex-col gap-4 pt-5 pb-3">
          <h1 className="text-2xl leading-none font-black tracking-tight uppercase">Compi</h1>
          <BarraAccesibilidad />
        </div>
      </header>

      <main id="contenido" className="flex flex-1 flex-col">
        {/* Integración Fase 4: pasar relacionadas={(consulta) => <FaqRelacionadas consulta={consulta} />}.
            `consulta` es ruta.problema (≤200); el Orientador no llama a esta función con urgencia ni derivación. */}
        <Orientador />
      </main>

      <footer className="bg-pie text-sobre-pie">
        <div className="contenedor py-8 text-base">
          <p>Compi le orienta sobre a dónde ir. No reemplaza la asesoría de un abogado.</p>
        </div>
      </footer>
    </>
  );
}
