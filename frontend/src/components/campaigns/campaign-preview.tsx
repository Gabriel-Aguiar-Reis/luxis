'use client'

import { type ReactNode, useState } from 'react'
import { ImagePlus, Loader2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
  DeviceFrame,
  type Device
} from '@/components/catalog/preview/site-chrome'
import { useCampaignPalettes } from '@/hooks/use-campaigns'
import { useMediaUpload } from '@/hooks/use-media-upload'
import type { CampaignFormValues } from '@/lib/campaigns'
import { photoObjectPosition } from '@/lib/photo'
import { cn } from '@/lib/utils'

export type PreviewImageField =
  | 'desktopImageUrl'
  | 'mobileImageUrl'
  | 'homeDesktopImageUrl'
  | 'homeMobileImageUrl'

type Props = {
  draft: CampaignFormValues
  device: Device
  /** Soltar um arquivo sobre uma imagem do previewer: envia e devolve a URL do campo. */
  onImageDrop?: (field: PreviewImageField, url: string) => void
}

const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)

/**
 * Área que aceita soltar uma imagem: envia pela política de campanha e avisa
 * qual campo recebeu a URL. O erro de envio aparece sobre a própria área.
 */
function DropArea({
  field,
  onImageDrop,
  className,
  children
}: {
  field: PreviewImageField
  onImageDrop?: Props['onImageDrop']
  className?: string
  children: ReactNode
}) {
  const t = useTranslations('Campaigns.preview')
  const { upload, uploading } = useMediaUpload('campaign')
  const [over, setOver] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function drop(file: File | undefined) {
    if (!file || !onImageDrop) return
    setError(null)
    try {
      const [url] = await upload([file])
      onImageDrop(field, url)
    } catch (e) {
      setError(e instanceof Error ? e.message : t('dropError'))
    }
  }

  return (
    <div
      data-testid={`drop-${field}`}
      onDragOver={(e) => {
        if (!onImageDrop) return
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        void drop(e.dataTransfer?.files?.[0])
      }}
      className={cn('relative', className)}
    >
      {children}
      {(over || uploading) && (
        <div className="absolute inset-0 z-10 flex items-center justify-center gap-2 bg-black/50 text-sm text-white">
          {uploading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <ImagePlus className="size-4" />
          )}
          {uploading ? t('uploading') : t('dropHere')}
        </div>
      )}
      {error && (
        <p
          role="alert"
          className="absolute inset-x-0 bottom-0 z-10 bg-red-700 px-2 py-1 text-xs text-white"
        >
          {error}
        </p>
      )}
    </div>
  )
}

function Photo({
  url,
  focus
}: {
  url: string
  focus: { focusX: number; focusY: number }
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- previewer de admin
    <img
      src={url}
      alt=""
      className="absolute inset-0 h-full w-full object-cover"
      style={{ objectPosition: photoObjectPosition(focus) }}
    />
  )
}

/**
 * Previewer da campanha: aplica a paleta do rascunho por variáveis, mostra o
 * bloco da home e o cabeçalho do Catálogo como o site os desenha
 * (CampaignHeader/HomeView, com as classes escolhidas pelo aparelho e não pela
 * janela) e deixa soltar uma imagem sobre a própria imagem do previewer.
 */
export function CampaignPreview({ draft, device, onImageDrop }: Props) {
  const t = useTranslations('Campaigns.preview')
  const { data: palettes } = useCampaignPalettes()
  const mobile = device === 'mobile'

  const tokens = palettes?.find((p) => p.key === draft.palette)?.tokens ?? {}
  const vars = Object.fromEntries(
    Object.entries(tokens).map(([k, v]) => [`--color-site-${kebab(k)}`, v])
  )

  const headerFocus = mobile
    ? { focusX: draft.mobileFocusX, focusY: draft.mobileFocusY }
    : { focusX: draft.desktopFocusX, focusY: draft.desktopFocusY }
  const headerField: PreviewImageField = mobile
    ? 'mobileImageUrl'
    : 'desktopImageUrl'
  const headerUrl = mobile
    ? draft.mobileImageUrl || draft.desktopImageUrl
    : draft.desktopImageUrl || draft.mobileImageUrl
  const homeField: PreviewImageField = mobile
    ? 'homeMobileImageUrl'
    : 'homeDesktopImageUrl'
  const homeUrl = mobile
    ? draft.homeMobileImageUrl || draft.homeDesktopImageUrl
    : draft.homeDesktopImageUrl || draft.homeMobileImageUrl

  const title = draft.title.trim() || t('titleFallback')
  const lead = draft.subtitle.trim() || t('leadFallback')
  const hasImage = !!headerUrl
  const mode = hasImage ? draft.headerMode : 'TEXT'

  const textBlock = (
    <div className="flex flex-col items-start gap-4">
      <h1
        className={cn(
          'text-site-primary text-4xl font-semibold',
          !mobile && 'text-5xl'
        )}
      >
        {title}
      </h1>
      <p className="max-w-prose text-lg">{lead}</p>
      {draft.buttonLabel.trim() && (
        <span className="bg-site-primary inline-flex min-h-11 items-center rounded-md px-5 text-sm font-medium text-white">
          {draft.buttonLabel.trim()}
        </span>
      )}
    </div>
  )

  return (
    <div
      style={vars}
      data-testid="campaign-preview"
      data-device={device}
      className="flex min-h-0 flex-1 flex-col"
    >
      <DeviceFrame device={device} label={t('frameLabel')}>
        {/* Bloco da home */}
        <section
          aria-label={t('homeLabel')}
          className={cn('px-4 py-8', !mobile && 'px-8 py-12')}
        >
          <div
            className={cn('grid items-center gap-8', !mobile && 'grid-cols-2')}
          >
            <div className="flex flex-col gap-5">
              <h2 className="text-site-primary text-4xl font-semibold">
                {draft.homeTitle.trim() || t('homeTitleDefault')}
              </h2>
              <p className="max-w-prose text-lg">
                {draft.homeText.trim() || t('homeTextDefault')}
              </p>
            </div>
            <DropArea
              field={homeField}
              onImageDrop={onImageDrop}
              className="bg-site-secondary/50 aspect-square w-full overflow-hidden rounded-lg"
            >
              {homeUrl ? (
                <Photo url={homeUrl} focus={{ focusX: 50, focusY: 50 }} />
              ) : (
                <span className="text-site-muted absolute inset-0 flex items-center justify-center text-xs">
                  {t('homeImageDefault')}
                </span>
              )}
            </DropArea>
          </div>
        </section>

        {/* Cabeçalho do Catálogo */}
        <section aria-label={t('headerLabel')} className="bg-site-secondary/40">
          {mode === 'BANNER' ? (
            <DropArea
              field={headerField}
              onImageDrop={onImageDrop}
              className={cn(
                'mx-auto w-full overflow-hidden',
                mobile ? 'aspect-[4/5]' : 'aspect-[3/1]'
              )}
            >
              <Photo url={headerUrl} focus={headerFocus} />
            </DropArea>
          ) : mode === 'HERO' ? (
            <div
              className={cn(
                'grid items-center gap-8 px-4 py-8',
                !mobile && 'grid-cols-2 px-8 py-16'
              )}
            >
              <DropArea
                field={headerField}
                onImageDrop={onImageDrop}
                className={cn(
                  'w-full overflow-hidden rounded-lg',
                  mobile ? 'aspect-[4/3]' : 'aspect-[4/5]',
                  !mobile && draft.heroSide === 'RIGHT' && 'order-last'
                )}
              >
                <Photo url={headerUrl} focus={headerFocus} />
              </DropArea>
              {textBlock}
            </div>
          ) : (
            <div className={cn('px-4 py-12', !mobile && 'px-8 py-24')}>
              {textBlock}
            </div>
          )}
        </section>
      </DeviceFrame>
    </div>
  )
}
