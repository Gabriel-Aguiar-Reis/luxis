/**
 * Insere uma transformação leve (largura, formato e qualidade automáticos)
 * em URLs do Cloudinary. Outras URLs são devolvidas sem alteração.
 */
export function cloudinaryThumb(url: string | undefined | null, width = 160) {
  if (!url) return ''
  if (!url.includes('res.cloudinary.com') || !url.includes('/upload/')) {
    return url
  }
  // Não duplica se já houver transformação logo após /upload/
  if (/\/upload\/(w_|c_|f_|q_)/.test(url)) return url

  return url.replace('/upload/', `/upload/w_${width},f_auto,q_auto/`)
}
