import { useEffect, useRef } from 'react'

const DEFAULT_INTERVAL = 5000

export function useRealtimeRefresh(refresh, { enabled = true, interval = DEFAULT_INTERVAL } = {}) {
  const refreshRef = useRef(refresh)
  const refreshingRef = useRef(false)

  useEffect(() => {
    refreshRef.current = refresh
  }, [refresh])

  useEffect(() => {
    if (!enabled) return undefined

    let active = true
    const run = () => {
      if (!active || document.visibilityState === 'hidden' || refreshingRef.current) return

      refreshingRef.current = true
      Promise.resolve()
        .then(() => refreshRef.current())
        .catch((error) => console.error('Realtime refresh failed:', error))
        .finally(() => {
          refreshingRef.current = false
        })
    }

    const timer = window.setInterval(run, interval)
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') run()
    }

    window.addEventListener('focus', run)
    document.addEventListener('visibilitychange', refreshWhenVisible)

    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('focus', run)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [enabled, interval])
}
