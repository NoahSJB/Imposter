import { useEffect } from 'react'

/**
 * Hält den Bildschirm wach, solange `active` gilt – etwa während der Timer läuft und das Handy
 * in der Tischmitte liegt. Wird vom Browser nicht unterstützt? Dann passiert einfach nichts.
 */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return

    let lock: WakeLockSentinel | null = null
    let cancelled = false

    const request = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const next = await navigator.wakeLock.request('screen')
        if (cancelled) void next.release()
        else lock = next
      } catch {
        // z. B. im Energiesparmodus
      }
    }

    // Nach dem Zurückkehren in die App gibt das System die Sperre frei – dann neu anfordern.
    const onVisibilityChange = () => void request()

    void request()
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisibilityChange)
      void lock?.release()
    }
  }, [active])
}
