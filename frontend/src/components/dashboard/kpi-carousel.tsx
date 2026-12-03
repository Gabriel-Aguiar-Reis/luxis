'use client'

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
  CarouselDots
} from '@/components/ui/carousel'
import { KpiCard } from '@/components/dashboard/kpi-card'

import { Skeleton } from '@/components/ui/skeleton'
import { LucideIcon } from 'lucide-react'

interface KpiCardData {
  title: string
  value: number
  icon: LucideIcon
  description?: string
  prefix?: string
  valueFormatter?: (value: number) => string
}

interface KpiCarouselProps {
  isLoading: boolean
  kpis: KpiCardData[]
  type?: string
}

export function KpiCarousel({ isLoading, kpis }: KpiCarouselProps) {
  return (
    <div className="w-full">
      {/* Mobile: grade 2 colunas, sem autoplay nem carrossel */}
      <div className="grid grid-cols-2 gap-2 md:hidden">
        {isLoading
          ? Array.from({ length: Math.max(1, kpis.length) }).map((_, i) => (
              <Skeleton key={i} className="h-32 w-full" />
            ))
          : kpis.map((kpi) => <KpiCard key={kpi.title} {...kpi} />)}
      </div>
      <Carousel
        className="mx-auto hidden w-[calc(100%-4rem)] max-w-6xl md:block md:w-[calc(100%-6rem)] md:max-w-264"
        opts={{ loop: true, align: 'center' }}
      >
        <CarouselContent className="-ml-2 py-2 sm:-ml-3 md:-ml-4">
          {isLoading
            ? Array.from({ length: Math.max(1, kpis.length) }).map((_, i) => (
                <CarouselItem
                  key={i}
                  className="basis-full pl-2 sm:basis-1/2 sm:pl-3 md:basis-1/3 md:pl-4 2xl:basis-1/4"
                >
                  <Skeleton className="h-32 w-full sm:h-32 md:h-36" />
                </CarouselItem>
              ))
            : kpis.map((kpi, i) => (
                <CarouselItem
                  key={kpi.title}
                  className="basis-full pl-2 sm:basis-1/2 sm:pl-3 md:basis-1/3 md:pl-4 2xl:basis-1/4"
                >
                  <KpiCard {...kpi} />
                </CarouselItem>
              ))}
        </CarouselContent>
        <CarouselPrevious className="z-10 -left-8 bg-background/90 md:-left-12" />
        <CarouselNext className="z-10 -right-8 bg-background/90 md:-right-12" />
        {!isLoading && <CarouselDots />}
      </Carousel>
    </div>
  )
}
