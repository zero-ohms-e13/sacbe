const LADO = 320

/** El logo del catálogo viene adentro (México) o como enlace (otros países). */
export async function datosDeLogo(logo: string | null | undefined): Promise<{ logo_blob: Blob | null; logo_ruta: string | null }> {
  if (!logo) return { logo_blob: null, logo_ruta: null }
  if (logo.startsWith('data:')) return { logo_blob: await (await fetch(logo)).blob(), logo_ruta: null }
  return { logo_blob: null, logo_ruta: logo }
}

/** Convierte la imagen elegida en un PNG chico, sin deformarla ni recortarla. */
export async function prepararLogo(archivo: File): Promise<Blob> {
  const url = URL.createObjectURL(archivo)
  try {
    const imagen = new Image()
    imagen.src = url
    await imagen.decode()
    // Un SVG sin medidas dice 0: se dibuja cuadrado.
    const [w, h] = [imagen.naturalWidth || LADO, imagen.naturalHeight || LADO]
    const vectorial = archivo.type === 'image/svg+xml'
    const escala = vectorial ? LADO / Math.max(w, h) : Math.min(LADO / Math.max(w, h), 1)
    const lienzo = document.createElement('canvas')
    lienzo.width = Math.max(Math.round(w * escala), 1)
    lienzo.height = Math.max(Math.round(h * escala), 1)
    lienzo.getContext('2d')!.drawImage(imagen, 0, 0, lienzo.width, lienzo.height)
    return await new Promise((bien, mal) =>
      lienzo.toBlob((b) => (b ? bien(b) : mal(new Error('No se pudo convertir la imagen'))), 'image/png'))
  } finally {
    URL.revokeObjectURL(url)
  }
}
