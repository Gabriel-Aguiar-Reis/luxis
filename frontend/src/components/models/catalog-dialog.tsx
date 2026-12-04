'use client'

import { useEffect, useState } from 'react'
import imageCompression from 'browser-image-compression'
import { Hash } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { z } from 'zod'
import {
  FormCheckboxCard,
  FormField,
  FormFieldLayout,
  FormInput,
  FormShell
} from '@/components/form'
import {
  CatalogGallery,
  type GalleryImage
} from '@/components/models/catalog-gallery'
import { useCloudinaryUpload } from '@/hooks/use-cloudinary-upload'
import {
  catalogErrorMessage,
  useSaveProductModelCatalog
} from '@/hooks/use-product-model-catalog'
import type { ProductModel } from '@/lib/api-types'

type CatalogDialogProps = {
  model?: ProductModel
  isOpen: boolean
  onClose: () => void
}

export type CatalogFormValues = {
  published: boolean
  featured: boolean
  sortOrder: string
  images: GalleryImage[]
}

/** Esquema do formulário: publicar exige ao menos uma foto (R6). */
export function catalogSchema(messages: {
  needsPhoto: string
  invalidOrder: string
}) {
  return z
    .object({
      published: z.boolean(),
      featured: z.boolean(),
      sortOrder: z
        .string()
        .regex(/^\d{1,7}$/, messages.invalidOrder)
        .refine((v) => Number(v) <= 1_000_000, messages.invalidOrder),
      images: z
        .array(z.object({ url: z.string().min(1), alt: z.string().optional() }))
        .max(10)
    })
    .refine((v) => !v.published || v.images.length > 0, {
      message: messages.needsPhoto,
      path: ['published']
    })
}

const valuesOf = (model?: ProductModel): CatalogFormValues => ({
  published: Boolean(model?.publishedAt),
  featured: model?.isFeatured ?? false,
  sortOrder: String(model?.sortOrder ?? 0),
  images: (model?.images ?? []).map((image) => ({
    url: image.url,
    ...(image.alt ? { alt: image.alt } : {})
  }))
})

async function compressImage(file: File): Promise<File> {
  return imageCompression(file, {
    maxWidthOrHeight: 1200,
    initialQuality: 0.8,
    useWebWorker: true
  })
}

/**
 * Catálogo de um modelo (só admin): publicação, destaque, ordem, galeria e
 * prévia do slug (somente leitura; o backend gera).
 */
export function CatalogDialog({ model, isOpen, onClose }: CatalogDialogProps) {
  const t = useTranslations('CatalogAdmin')
  const form = useForm<CatalogFormValues>({
    resolver: zodResolver(
      catalogSchema({
        needsPhoto: t('publishNeedsPhoto'),
        invalidOrder: t('invalidOrder')
      })
    ),
    defaultValues: valuesOf(model)
  })
  const { save } = useSaveProductModelCatalog()
  const { upload } = useCloudinaryUpload()
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (isOpen && model) {
      form.reset(valuesOf(model))
      setError(null)
    }
  }, [model, isOpen, form])

  if (!model) return null
  const current = model

  const images = form.watch('images')
  const noPhoto = images.length === 0

  async function uploadFiles(files: File[]) {
    setUploading(true)
    setError(null)
    const urls: string[] = []
    try {
      for (const file of files) {
        urls.push(await upload(await compressImage(file)))
      }
    } catch {
      setError(t('uploadError'))
    } finally {
      setUploading(false)
    }
    return urls
  }

  async function submit(values: CatalogFormValues) {
    const before = valuesOf(current)
    const imagesChanged =
      JSON.stringify(values.images) !== JSON.stringify(before.images)
    const order = Number(values.sortOrder)
    try {
      await save(current.id, {
        ...(imagesChanged ? { images: values.images } : {}),
        ...(values.published !== before.published
          ? { published: values.published }
          : {}),
        ...(values.featured !== before.featured
          ? { featured: values.featured }
          : {}),
        ...(order !== Number(before.sortOrder) ? { sortOrder: order } : {})
      })
    } catch (err) {
      setError(catalogErrorMessage(err, t('saveError')))
      return
    }
    toast.success(t('saved'))
    onClose()
  }

  return (
    <FormShell
      variant="sheet"
      open={isOpen}
      onClose={onClose}
      form={form}
      isSubmitting={uploading || form.formState.isSubmitting}
      onSubmit={submit}
      title={t('title', { name: current.name.value })}
      description={t('description')}
      submitLabel={t('save')}
      cancelLabel={t('cancel')}
      error={error ?? undefined}
      sections={[
        {
          id: 'publication',
          title: t('publicationTitle'),
          fields: ['published', 'sortOrder'],
          content: (
            <>
              <FormField
                control={form.control}
                name="published"
                render={({ field }) => (
                  <FormCheckboxCard
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    label={t('published')}
                    description={
                      noPhoto ? t('publishNeedsPhoto') : t('publishedHint')
                    }
                    disabled={noPhoto && !field.value}
                  />
                )}
              />
              <FormField
                control={form.control}
                name="featured"
                render={({ field }) => (
                  <FormCheckboxCard
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    label={t('featured')}
                    description={t('featuredHint')}
                  />
                )}
              />
              <FormField
                control={form.control}
                name="sortOrder"
                label={t('sortOrder')}
                hint={t('sortOrderHint')}
                render={({ field }) => (
                  <FormInput
                    {...field}
                    icon={Hash}
                    inputMode="numeric"
                    maxLength={7}
                    onChange={(e) =>
                      field.onChange(e.target.value.replace(/\D/g, ''))
                    }
                  />
                )}
              />
              <FormFieldLayout label={t('slug')} hint={t('slugHint')}>
                {(ids) => (
                  <FormInput
                    {...ids}
                    value={current.slug ?? ''}
                    placeholder={t('slugPending')}
                    disabled
                    readOnly
                  />
                )}
              </FormFieldLayout>
            </>
          )
        },
        {
          id: 'gallery',
          title: t('galleryTitle'),
          content: (
            <CatalogGallery
              images={images}
              onChange={(next) =>
                form.setValue('images', next, {
                  shouldDirty: true,
                  shouldValidate: true
                })
              }
              onUpload={uploadFiles}
              uploading={uploading}
            />
          )
        }
      ]}
    />
  )
}
