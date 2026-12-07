/** Foco (0–100) por imagem; o recorte 3:4 é feito na exibição com object-position. */
export type PhotoFocus = { focusX?: number; focusY?: number }

export const PHOTO_MIN_WIDTH = 900
export const PHOTO_MIN_HEIGHT = 1200

const clamp = (value: number | undefined) =>
  Number.isFinite(value) ? Math.min(100, Math.max(0, value as number)) : 50

/** `object-position` do foco da imagem; sem foco usa o centro. */
export function photoObjectPosition(image: PhotoFocus): string {
  return `${clamp(image.focusX)}% ${clamp(image.focusY)}%`
}

/** Dica de largura (atributo `sizes` do next/image) para uma foto de `px` pixels. */
export function photoWidthHint(px: number): string {
  return `${Math.round(px)}px`
}

/** Lê largura e altura do arquivo no navegador (sem enviar nada). */
export function readImageSize(
  file: Blob
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve({ width: img.naturalWidth, height: img.naturalHeight })
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('image-unreadable'))
    }
    img.src = url
  })
}

export function isLowResolution(size: { width: number; height: number }) {
  return size.width < PHOTO_MIN_WIDTH || size.height < PHOTO_MIN_HEIGHT
}
