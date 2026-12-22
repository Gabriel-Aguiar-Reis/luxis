// Loader do next/image (next.config.ts, `images.loaderFile`). Não há otimizador:
// cada envio grava três JPEG e aqui só se escolhe o objeto pela largura pedida.
// Sem 'use client': o getImageProps de componente de servidor também o chama.

// Só o original da mídia do sistema casa; variante, query string, arquivo de
// public/ e URL de fora (seed) passam intactos.
const ORIGINAL_RE =
  /(\/(?:product-models|campaigns)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(?:jpg|png|webp)$/i

// Lado maior de cada variante (o mesmo que o painel gera).
const THUMB_WIDTH = 480
const MEDIUM_WIDTH = 960

export default function imageLoader({
  src,
  width
}: {
  src: string
  width: number
  quality?: number
}): string {
  if (width > MEDIUM_WIDTH) return src
  const variant = width <= THUMB_WIDTH ? 'thumb' : 'medium'
  return src.replace(ORIGINAL_RE, `$1-${variant}.jpg`)
}
