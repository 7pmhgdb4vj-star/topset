import { MotionConfig } from 'motion/react'
import { useEffect } from 'react'
import { toast } from 'sonner'
import { TabBar } from '@/components/TabBar'
import { Toaster } from '@/components/ui/toaster'
import { useRoute } from '@/lib/router'
import { ExercisesScreen } from '@/screens/ExercisesScreen'
import { ProgressScreen } from '@/screens/ProgressScreen'
import { TrainScreen } from '@/screens/TrainScreen'
import { useStore } from '@/store/useStore'

export function App() {
  const status = useStore((s) => s.status)
  const saveError = useStore((s) => s.saveError)
  const route = useRoute()

  useEffect(() => {
    void useStore.getState().init()
  }, [])

  useEffect(() => {
    if (!saveError) return
    toast.error('Could not save to this device', {
      description: 'Storage may be full or blocked. Export a backup to be safe.',
      duration: 8000,
    })
    useStore.setState({ saveError: false })
  }, [saveError])

  return (
    // Honour the system's Reduce Motion setting: transforms are dropped, fades remain.
    <MotionConfig reducedMotion="user">
      <div
        data-vaul-drawer-wrapper
        className="mx-auto flex h-full w-full max-w-[30rem] flex-col bg-bg"
      >
        <main className="relative min-h-0 flex-1">
          {status === 'ready' ? (
            <div key={route.tab} className="h-full animate-fade">
              {route.tab === 'train' ? <TrainScreen /> : null}
              {route.tab === 'progress' ? <ProgressScreen route={route} /> : null}
              {route.tab === 'exercises' ? <ExercisesScreen /> : null}
            </div>
          ) : status === 'error' ? (
            <StorageError />
          ) : null}
        </main>
        <TabBar active={route.tab} />
      </div>
      <Toaster />
    </MotionConfig>
  )
}

function StorageError() {
  return (
    <div className="flex h-full flex-col items-center justify-center px-8 text-center">
      <h1 className="text-title2 font-semibold text-fg">Storage is unavailable</h1>
      <p className="mt-2 max-w-[18rem] text-subhead text-fg-subtle">
        Topset keeps your training log on this device, and the browser is blocking that right
        now. Leaving private browsing or freeing up space usually fixes it.
      </p>
    </div>
  )
}
