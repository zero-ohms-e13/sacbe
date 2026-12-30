export function Proximamente({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className="contenido pt-6">
      <h1 className="text-4xl">{titulo}</h1>
      <p className="mt-3 max-w-prose text-lg">{texto}</p>
      <p className="mt-2 text-lg text-suave">Todavía no está lista esta parte.</p>
    </div>
  )
}
