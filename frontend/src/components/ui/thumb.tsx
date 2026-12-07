import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/**
 * Miniatura do admin. As fotos vêm do arquivo original (até 2400 px; o admin não
 * usa `next/image` nem tem otimizador de borda), então toda miniatura carrega sob
 * demanda e decodifica fora da thread principal; `width`/`height` reservam o
 * espaço (sem salto de layout) e o tamanho visível vem das classes. Limite
 * conhecido: o navegador ainda baixa o original de quem entra na janela.
 */
export function Thumb({
  width = 96,
  height = 96,
  className,
  alt,
  ...props
}: Omit<ComponentProps<'img'>, 'loading' | 'decoding'> & { alt: string }) {
  return (
    <img
      width={width}
      height={height}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={cn('object-cover', className)}
      {...props}
    />
  )
}
