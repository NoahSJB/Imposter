import { AnimatePresence, MotionConfig } from 'framer-motion'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from './components/Button'
import { HelpSheet } from './components/HelpSheet'
import { PlayScreen } from './components/PlayScreen'
import { ReadyScreen } from './components/ReadyScreen'
import { ResultScreen } from './components/ResultScreen'
import { RevealScreen } from './components/RevealScreen'
import { SetupScreen } from './components/SetupScreen'
import { Sheet } from './components/Sheet'
import { categories } from './data'
import { createRound } from './game/logic'
import { loadSettings, loadUsedWords, saveSettings, saveUsedWords } from './game/storage'
import { vibrate } from './lib/ui'
import type { Round, Settings } from './types'

type ScreenName = 'setup' | 'reveal' | 'ready' | 'play' | 'result'
type Dialog = 'help' | 'abort' | 'reveal' | null

interface AppProps {
  /** Meldet, ob gerade keine Runde läuft (dann dürfen Updates eingespielt werden). */
  onIdleChange?: (idle: boolean) => void
}

export default function App({ onIdleChange }: AppProps) {
  const categoryIds = useMemo(() => categories.map((c) => c.id), [])
  const [settings, setSettings] = useState<Settings>(() => loadSettings(categoryIds))
  const [screen, setScreen] = useState<ScreenName>('setup')
  const [round, setRound] = useState<Round | null>(null)
  const [roundNumber, setRoundNumber] = useState(0)
  const [dialog, setDialog] = useState<Dialog>(null)

  useEffect(() => {
    saveSettings(settings)
  }, [settings])

  useEffect(() => {
    onIdleChange?.(screen === 'setup')
  }, [screen, onIdleChange])

  // Beim Seitenwechsel oben anfangen – wie beim Öffnen einer neuen Ansicht in einer App.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [screen])

  const closeDialog = useCallback(() => setDialog(null), [])

  function startRound() {
    const next = createRound({ settings, categories, usedWords: loadUsedWords() })
    saveUsedWords(next.usedWords)
    setRound(next.round)
    setRoundNumber((n) => n + 1)
    setScreen('reveal')
  }

  function abortRound() {
    setDialog(null)
    setRound(null)
    setScreen('setup')
  }

  function revealResult() {
    setDialog(null)
    vibrate([20, 60, 30])
    setScreen('result')
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-backdrop" aria-hidden="true" />

      <AnimatePresence mode="wait" initial={false}>
        {screen === 'setup' && (
          <SetupScreen
            key="setup"
            settings={settings}
            onChange={setSettings}
            onStart={startRound}
            onOpenHelp={() => setDialog('help')}
          />
        )}
        {screen === 'reveal' && round && (
          <RevealScreen
            key={`reveal-${roundNumber}`}
            round={round}
            onDone={() => setScreen('ready')}
            onAbort={() => setDialog('abort')}
          />
        )}
        {screen === 'ready' && round && (
          <ReadyScreen
            key="ready"
            round={round}
            onStart={() => setScreen('play')}
            onAbort={() => setDialog('abort')}
          />
        )}
        {screen === 'play' && round && (
          <PlayScreen
            key="play"
            round={round}
            onRequestReveal={() => setDialog('reveal')}
            onAbort={() => setDialog('abort')}
          />
        )}
        {screen === 'result' && round && (
          <ResultScreen
            key="result"
            round={round}
            onNewRound={startRound}
            onChangeSettings={() => setScreen('setup')}
          />
        )}
      </AnimatePresence>

      <HelpSheet open={dialog === 'help'} onClose={closeDialog} />

      <Sheet open={dialog === 'reveal'} onClose={closeDialog} title="Wirklich auflösen?">
        <p className="mt-2 text-[1.0625rem] leading-snug text-ink/75">
          Danach sehen alle den Begriff und wer geblufft hat. Die Runde ist damit vorbei.
        </p>
        <div className="mt-6 space-y-2.5">
          <Button variant="danger" onClick={revealResult}>
            Ja, auflösen
          </Button>
          <Button variant="light" className="bg-mist! shadow-none!" onClick={closeDialog}>
            Noch nicht
          </Button>
        </div>
      </Sheet>

      <Sheet open={dialog === 'abort'} onClose={closeDialog} title="Runde abbrechen?">
        <p className="mt-2 text-[1.0625rem] leading-snug text-ink/75">
          Die verteilten Rollen gehen verloren. Namen und Einstellungen bleiben gespeichert.
        </p>
        <div className="mt-6 space-y-2.5">
          <Button variant="danger" onClick={abortRound}>
            Runde abbrechen
          </Button>
          <Button variant="light" className="bg-mist! shadow-none!" onClick={closeDialog}>
            Weiterspielen
          </Button>
        </div>
      </Sheet>
    </MotionConfig>
  )
}
