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

/**
 * Sucht sofort nach einer neuen Version und lädt die Seite neu. Gebraucht wird das, wenn ein
 * Mitspieler einem Spiel beitreten will, dessen Host schon eine neuere Version der App hat.
 */
export async function updateNow() {
  try {
    const registration = await navigator.serviceWorker?.getRegistration()
    await registration?.update()
    // Kurz warten, bis der neue Service Worker installiert ist und sich meldet.
    for (let i = 0; i < 20 && !updateWaiting; i++) {
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
  } catch {
    // Ohne Netz oder Service Worker bleibt nur das einfache Neuladen.
  }
  if (updateWaiting) {
    updateWaiting = false
    await applyUpdate(true)
  } else {
    window.location.reload()
  }
}
