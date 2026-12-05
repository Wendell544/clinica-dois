import { lazy, Suspense } from 'react'

const LazySonner = lazy(() => import('@/components/ui/sonner').then((m) => ({ default: m.Toaster })))

/** Toaster carregado de forma assíncrona (fora do pacote principal). */
export function Toaster() {
  return (
    <Suspense fallback={null}>
      <LazySonner />
    </Suspense>
  )
}
