import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { createProductModelImageUploadUrl } from '@/api/product-models/product-models'
import type { CreateImageUploadUrlDtoContentType } from '@/api/model/createImageUploadUrlDtoContentType'

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/**
 * Envio direto ao S3 por POST pré-assinado: pede a política ao backend,
 * manda os campos da política e o arquivo (sempre por último) e devolve a
 * URL pública (CloudFront). Recusa tipo e tamanho fora da política antes
 * de chamar a rede.
 */
export function useMediaUpload() {
  const t = useTranslations('HookFeedback.media')
  const [uploading, setUploading] = useState(false)

  async function uploadOne(file: File): Promise<string> {
    if (!ALLOWED_TYPES.includes(file.type)) throw new Error(t('badType'))
    if (file.size > MAX_UPLOAD_BYTES) throw new Error(t('tooBig'))
    const response = await createProductModelImageUploadUrl({
      contentType: file.type as CreateImageUploadUrlDtoContentType
    })
    const policy = response.data as {
      url: string
      fields: Record<string, string>
      publicUrl: string
    }
    const form = new FormData()
    for (const [name, value] of Object.entries(policy.fields)) {
      form.append(name, value)
    }
    form.append('file', file)
    const sent = await fetch(policy.url, { method: 'POST', body: form })
    if (!sent.ok) throw new Error(t('uploadError'))
    return policy.publicUrl
  }

  async function upload(files: File[]): Promise<string[]> {
    setUploading(true)
    try {
      const urls: string[] = []
      for (const file of files) urls.push(await uploadOne(file))
      return urls
    } finally {
      setUploading(false)
    }
  }

  return { upload, uploading }
}
