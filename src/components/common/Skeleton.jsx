function Skeleton({ className = '' }) {
  return <span aria-hidden="true" className={`block animate-pulse rounded-lg bg-dark/10 ${className}`} />
}

export function BookCardSkeleton({ compact = false }) {
  if (compact) {
    return (
      <div className="overflow-hidden rounded-xl border border-dark/10 bg-white shadow-sm">
        <Skeleton className="aspect-[3/4] rounded-none" />
        <div className="space-y-2 p-2 sm:p-3">
          <Skeleton className="h-3.5 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="mt-2 h-4 w-1/3" />
        </div>
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-xl border border-dark/10 bg-white">
      <Skeleton className="aspect-[4/5] rounded-none" />
      <div className="space-y-3 p-4">
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-4 w-1/3" />
      </div>
    </div>
  )
}

export function AuthorCardSkeleton() {
  return (
    <div className="rounded-xl border border-dark/10 bg-white p-5">
      <div className="flex items-center gap-4">
        <Skeleton className="h-16 w-16 shrink-0 rounded-full" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      </div>
      <Skeleton className="mt-5 h-12 w-full" />
    </div>
  )
}

export function TableRowSkeleton({ columns = 4 }) {
  return (
    <div className="grid gap-4 border-b border-dark/10 px-4 py-4" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {Array.from({ length: columns }, (_, index) => <Skeleton key={index} className="h-4 w-4/5" />)}
    </div>
  )
}

export function StatCardSkeleton() {
  return (
    <div className="rounded-xl border border-dark/10 bg-white p-5">
      <div className="flex justify-between">
        <div className="space-y-3">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-9 w-20" />
        </div>
        <Skeleton className="h-11 w-11 rounded-lg" />
      </div>
    </div>
  )
}

export function TableSkeletonRows({ rows = 5, columns = 5 }) {
  return Array.from({ length: rows }, (_, rowIndex) => (
    <tr key={`skeleton-row-${rowIndex}`} aria-hidden="true" className="border-t border-slate-100">
      {Array.from({ length: columns }, (_, colIndex) => (
        <td key={`skeleton-col-${colIndex}`} className="px-4 py-3.5">
          <span
            className={`block h-4 animate-pulse rounded bg-slate-200/80 ${
              colIndex === 0 ? 'w-3/4' : colIndex === columns - 1 ? 'w-1/2 ml-auto' : 'w-2/3'
            }`}
          />
        </td>
      ))}
    </tr>
  ))
}

export function HomeCircleCarouselSkeleton({ count = 10, paddingClass = 'md:pt-6' }) {
  return (
    <section aria-hidden="true" className={`bg-cream px-3.5 md:px-6 ${paddingClass}`}>
      <div className="mx-auto max-w-7xl">
        <div className="flex items-end justify-between gap-5">
          <Skeleton className="h-5 w-28 md:h-6" />
          <Skeleton className="h-4 w-20" />
        </div>
        <div className="mt-3 flex gap-3 overflow-hidden pb-1 sm:gap-5">
          {Array.from({ length: count }, (_, index) => (
            <div
              key={index}
              className="flex w-[72px] shrink-0 flex-col items-center gap-1.5 py-1.5 sm:w-24 lg:gap-3"
            >
              <Skeleton className="aspect-square w-full rounded-full" />
              <Skeleton className="h-3.5 w-4/5" />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export function BookCarouselSectionSkeleton({ count = 6 }) {
  return (
    <section aria-hidden="true" className="bg-cream px-3.5 py-3 md:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="flex items-end justify-between gap-5">
          <Skeleton className="mt-2 h-5 w-36 md:h-6" />
          <Skeleton className="h-5 w-5 rounded-full" />
        </div>
        <div className="mt-3.5 flex gap-2.5 overflow-hidden sm:gap-4">
          {Array.from({ length: count }, (_, index) => (
            <div key={index} className="w-[46%] shrink-0 sm:w-[30%] md:w-[23%] lg:w-[19%]">
              <BookCardSkeleton compact />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export function BookDetailsSkeleton() {
  return (
    <main aria-hidden="true" className="min-h-[65vh] bg-cream">
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-5 sm:py-6 md:px-8">
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-12" />
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-4 w-32" />
        </div>

        <section className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:items-start lg:gap-8">
          <div className="mx-auto w-full max-w-[230px] sm:max-w-[270px] lg:max-w-[310px]">
            <Skeleton className="mb-2 h-7 w-36 rounded-full" />
            <Skeleton className="aspect-[3/4] w-full rounded-lg" />
          </div>

          <div className="flex flex-col space-y-3">
            <Skeleton className="h-7 w-3/4" />
            <Skeleton className="h-4 w-44" />
            <div className="flex gap-2">
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-6 w-24 rounded-full" />
            </div>
            <Skeleton className="h-5 w-40" />
            <div className="grid max-w-md grid-cols-2 gap-4 border-y border-dark/10 py-3">
              <Skeleton className="h-9 w-28" />
              <Skeleton className="h-9 w-28" />
            </div>
            <Skeleton className="h-8 w-36" />
            <div className="space-y-2 pt-1">
              <Skeleton className="h-4 w-full max-w-xl" />
              <Skeleton className="h-4 w-11/12 max-w-xl" />
              <Skeleton className="h-4 w-4/5 max-w-lg" />
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <Skeleton className="h-11 w-28" />
              <Skeleton className="h-11 w-40" />
              <Skeleton className="h-11 w-11" />
              <Skeleton className="h-11 w-11" />
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}

export function AuthorProfileSkeleton() {
  return (
    <div aria-hidden="true" className="min-h-[65vh] bg-cream">
      <section className="bg-dark-gray px-5 py-12 text-white md:px-8">
        <div className="mx-auto grid max-w-7xl items-center gap-7 md:grid-cols-[12rem_1fr]">
          <span className="block h-44 w-44 animate-pulse rounded-full bg-white/15" />
          <div className="space-y-3">
            <span className="block h-4 w-20 animate-pulse rounded bg-white/15" />
            <span className="block h-9 w-64 max-w-full animate-pulse rounded bg-white/20" />
            <span className="block h-4 w-full max-w-2xl animate-pulse rounded bg-white/10" />
            <span className="block h-4 w-4/5 max-w-xl animate-pulse rounded bg-white/10" />
          </div>
        </div>
      </section>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-5 md:px-8 md:py-12">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <BookCardSkeleton key={index} compact />
          ))}
        </div>
      </main>
    </div>
  )
}

export function MagazineCardSkeleton() {
  return (
    <div aria-hidden="true" className="overflow-hidden rounded-xl border border-dark/10 bg-white">
      <Skeleton className="aspect-[16/10] w-full rounded-none" />
      <div className="space-y-3 p-5">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="h-6 w-5/6" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>
    </div>
  )
}

export function MagazinePostSkeleton() {
  return (
    <div aria-hidden="true" className="min-h-[65vh] bg-cream">
      <main className="mx-auto max-w-4xl px-5 py-8 md:px-8 md:py-12">
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-12" />
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-4 w-40" />
        </div>
        <div className="mt-8 space-y-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-7 w-24 rounded-full" />
            <Skeleton className="h-5 w-28" />
          </div>
          <Skeleton className="h-10 w-5/6 md:h-14" />
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="mt-6 aspect-[16/8] w-full rounded-xl" />
          <div className="mx-auto mt-10 max-w-3xl space-y-4">
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-11/12" />
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-4/5" />
          </div>
        </div>
      </main>
    </div>
  )
}

export function OrderSuccessSkeleton() {
  return (
    <main aria-hidden="true" className="flex min-h-[75vh] items-center justify-center bg-cream px-5 py-16">
      <div className="w-full max-w-2xl rounded-2xl bg-white p-7 shadow-xl md:p-10">
        <Skeleton className="mx-auto h-16 w-16 rounded-full" />
        <Skeleton className="mx-auto mt-5 h-9 w-56" />
        <Skeleton className="mx-auto mt-3 h-5 w-64" />
        <div className="mt-7 rounded-xl bg-cream p-5">
          <Skeleton className="mx-auto h-4 w-24" />
          <Skeleton className="mx-auto mt-2 h-8 w-44" />
          <Skeleton className="mx-auto mt-4 h-4 w-28" />
        </div>
        <div className="mt-7 flex justify-center gap-3">
          <Skeleton className="h-11 w-32" />
          <Skeleton className="h-11 w-32" />
        </div>
      </div>
    </main>
  )
}

export function RoutePageSkeleton() {
  return (
    <div aria-hidden="true" className="min-h-[65vh] bg-cream px-5 py-10 md:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="space-y-3">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <StatCardSkeleton key={index} />
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-44 w-full rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  )
}

export default Skeleton
