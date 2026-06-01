import { Suspense, lazy } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { usePageTitle } from '@/hooks/use-page-title'

const HonchoScreen = lazy(async () => {
  const module = await import('@/screens/honcho/honcho-screen')
  return { default: module.HonchoScreen }
})

export const Route = createFileRoute('/honcho')({
  ssr: false,
  component: function HonchoRoute() {
    usePageTitle('Honcho')

    return (
      <Suspense
        fallback={
          <div className="flex h-full min-h-[240px] items-center justify-center px-4 text-sm text-primary-500 dark:text-neutral-400">
            Loading Honcho…
          </div>
        }
      >
        <HonchoScreen />
      </Suspense>
    )
  },
})
