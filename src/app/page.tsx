export default function Inicio() {
  return (
    <>
      <header className="banda-azul">
        <div className="contenedor flex flex-col gap-4 pt-5 pb-3">
          <h1 className="text-2xl leading-none font-black tracking-tight uppercase">Compi</h1>
        </div>
      </header>

      <main id="contenido" className="flex flex-1 flex-col">
        <div className="contenedor py-8">
          <p>Estamos preparando la orientación. Vuelva pronto.</p>
        </div>
      </main>

      <footer className="bg-pie text-sobre-pie">
        <div className="contenedor py-8 text-base">
          <p>Compi le orienta sobre a dónde ir. No reemplaza la asesoría de un abogado.</p>
        </div>
      </footer>
    </>
  );
}
