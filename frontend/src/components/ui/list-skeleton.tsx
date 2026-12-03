import { cn } from 'cn'
import { Skeleton } from '@/components/ui/skeleton'

type ListSkeletonProps = {
  rows?: number
  className?: string
}

/** Placeholder com forma de lista/cards para telas de listagem em carga. */
export function ListSkeleton({ rows = 5, className }: ListSkeletonProps) {
  return (
    <div
      className={cn('flex flex-col gap-3', className)}
      aria-busy="true"
      aria-live="polite"
      data-slot="list-skeleton"
    >
      <Skeleton className="h-11 w-full md:h-9 md:max-w-sm" />
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="flex items-center gap-3 rounded-lg border p-3"
        >
          <Skeleton className="size-12 shrink-0 rounded-md" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-6 w-16 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  )
}
