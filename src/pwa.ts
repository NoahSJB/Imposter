import { registerSW } from 'virtual:pwa-register'

/**
 * Service Worker für Offline-Betrieb und Updates.
 *
 * Eine neue Version wird im Hintergrund geladen, aber erst aktiviert, wenn gerade
 * keine Runde läuft – sonst würde das Neuladen mitten im Spiel die Rollen verwerfen.
 */
let updateWaiting = false
let idle = true

const applyUpdate = registerSW({
  immediate: true,
  onNeedRefresh() {
    updateWaiting = true
    applyWhenIdle()
  },
})

function applyWhenIdle() {
  if (!updateWaiting || !idle) return
  updateWaiting = false
  void applyUpdate(true)
}

/** Von der App gemeldet: true, solange nur die Einstellungen zu sehen sind. */
export function setIdle(value: boolean) {
  idle = value
  applyWhenIdle()
}
