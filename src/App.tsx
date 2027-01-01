import { AnimatePresence, MotionConfig } from 'framer-motion'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from './components/Button'
import { HelpSheet } from './components/HelpSheet'
import { InvitePanel } from './components/InvitePanel'
import { JoinScreen } from './components/JoinScreen'
import { LobbyScreen } from './components/LobbyScreen'
import { OwnCardScreen } from './components/OwnCardScreen'
import { PlayScreen } from './components/PlayScreen'
import { ReadyScreen } from './components/ReadyScreen'
import { ResultScreen } from './components/ResultScreen'
import { RevealScreen, RoleCard } from './components/RevealScreen'
import { SeatScreen } from './components/SeatScreen'
import { SetupScreen } from './components/SetupScreen'
import { Sheet } from './components/Sheet'
import { categories } from './data'
import { createRound, maxImpostors, resolveNames } from './game/logic'
import {
  createGameCode,
  decodeGameCode,
  deriveRound,
  fingerprintText,
  parseInviteHash,
  type MultiSession,
} from './game/multiplayer'
import {
  loadMultiSession,
  loadSettings,
  loadUsedWords,
  saveMultiSession,
  saveSettings,
  saveUsedWords,
} from './game/storage'
import { primeAudio } from './lib/sound'
import { vibrate } from './lib/ui'
import type { Round, Settings } from './types'

/**
 * Ein Handy:      setup → reveal → ready → play → result
 * Mehrere Handys: setup → lobby → card → play → result → card …   (Host)
 *                 join/QR-Code → seat → card → card …             (Mitspieler)
 */
type ScreenName = 'setup' | 'reveal' | 'ready' | 'play' | 'result' | 'join' | 'seat' | 'lobby' | 'card'
type Dialog = 'help' | 'abort' | 'reveal' | 'invite' | 'peek' | null

interface AppProps {
  /** Meldet, ob gerade keine Runde läuft (dann dürfen Updates eingespielt werden). */
  onIdleChange?: (idle: boolean) => void
  /** Sucht sofort nach einer neuen Version der App und lädt neu. */
  onRequestUpdate?: () => void
}

interface InitialState {
  screen: ScreenName
  multi: MultiSession | null
  versionMismatch: boolean
}

/**
 * Womit startet die App? Mit einem gescannten Beitrittslink, mit einer laufenden
 * Mehr-Handy-Partie (nach versehentlichem Neuladen) oder ganz normal mit den Einstellungen.
 */
function readInitialState(): InitialState {
  const stored = loadMultiSession(categories)
  const resume = (session: MultiSession): InitialState => ({
    screen: session.seat === null ? 'seat' : 'card',
    multi: session,
    versionMismatch: false,
  })

  const invite = parseInviteHash(window.location.hash)
  if (invite) {
    const decoded = decodeGameCode(invite.code, categories)
    if (!decoded.ok || invite.fingerprint !== fingerprintText(categories)) {
      // Der Link bleibt in der Adresse stehen: Nach dem Aktualisieren der App wird er erneut ausgewertet.
      return { screen: 'join', multi: null, versionMismatch: true }
    }
    window.history.replaceState(null, '', window.location.pathname + window.location.search)

    // Wer denselben Code noch einmal scannt, bleibt in seiner Runde und auf seinem Platz.
    const previous = stored?.code === decoded.code ? stored : null
    if (previous?.role === 'host') return resume(previous)

    const { playerCount } = decoded.config
    const personalSeat =
      invite.seat !== null && invite.seat > 0 && invite.seat < playerCount ? invite.seat : null
    return resume({
      code: decoded.code,
      config: decoded.config,
      names: invite.names.length === playerCount ? invite.names : (previous?.names ?? null),
      seat: personalSeat ?? previous?.seat ?? null,
      seatLocked: personalSeat !== null || (previous?.seatLocked ?? false),
      role: 'guest',
      round: previous?.round ?? 1,
    })
  }

  if (stored) return resume(stored)
  return { screen: 'setup', multi: null, versionMismatch: false }
}

export default function App({ onIdleChange, onRequestUpdate }: AppProps) {
  const categoryIds = useMemo(() => categories.map((c) => c.id), [])
  const [initial] = useState(readInitialState)
  const [settings, setSettings] = useState<Settings>(() => loadSettings(categoryIds))
  const [screen, setScreen] = useState<ScreenName>(initial.screen)
  const [multi, setMulti] = useState<MultiSession | null>(initial.multi)
  const [round, setRound] = useState<Round | null>(null)
  const [roundNumber, setRoundNumber] = useState(0)
  const [dialog, setDialog] = useState<Dialog>(null)

  // Bei mehreren Handys wird die Runde nicht gespeichert, sondern aus Code und Rundennummer berechnet.
  const multiRound = useMemo(() => (multi ? deriveRound(multi, categories, multi.round) : null), [multi])
  const activeRound = multi ? multiRound : round
  const isHost = multi?.role === 'host'
  const timerMinutes = settings.timerEnabled ? settings.timerMinutes : undefined

  useEffect(() => {
    saveSettings(settings)
  }, [settings])

  useEffect(() => {
    saveMultiSession(multi)
  }, [multi])

  useEffect(() => {
    onIdleChange?.(screen === 'setup' || screen === 'join')
  }, [screen, onIdleChange])

  // Beim Seitenwechsel oben anfangen – wie beim Öffnen einer neuen Ansicht in einer App.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [screen])

  const closeDialog = useCallback(() => setDialog(null), [])

  // ── Ein Handy ──────────────────────────────────────────────────────────────────────────────

  function startSingleRound() {
    primeAudio()
    const next = createRound({
      settings,
      categories,
      usedWords: loadUsedWords(),
      previousOrder: round?.order,
    })
    saveUsedWords(next.usedWords)
    setRound(next.round)
    setRoundNumber((n) => n + 1)
    setScreen('reveal')
  }

  // ── Mehrere Handys ─────────────────────────────────────────────────────────────────────────

  function createGame() {
    primeAudio()
    const config = {
      playerCount: settings.playerCount,
      impostorCount: Math.min(settings.impostorCount, maxImpostors(settings.playerCount)),
      hintCount: settings.hintCount,
      categoryId: settings.categoryId,
    }
    setMulti({
      code: createGameCode(config, categories),
      config,
      names: resolveNames(settings.names, settings.playerCount),
      seat: 0,
      seatLocked: true,
      role: 'host',
      round: 1,
    })
    setScreen('lobby')
  }

  function joinByCode(code: string) {
    const decoded = decodeGameCode(code, categories)
    if (!decoded.ok) return
    setMulti({
      code: decoded.code,
      config: decoded.config,
      names: null,
      seat: null,
      seatLocked: false,
      role: 'guest',
      round: 1,
    })
    setScreen('seat')
  }

  function changeRound(delta: number) {
    if (!multi) return
    primeAudio()
    setMulti({ ...multi, round: Math.max(1, multi.round + delta) })
    setScreen('card')
  }

  function leaveGame() {
    setDialog(null)
    setMulti(null)
    setRound(null)
    setScreen('setup')
  }

  function revealResult() {
    setDialog(null)
    vibrate([20, 60, 30])
    setScreen('result')
  }

  const abortTexts = !multi
    ? {
        title: 'Runde abbrechen?',
        body: 'Die verteilten Rollen gehen verloren. Namen und Einstellungen bleiben gespeichert.',
        confirm: 'Runde abbrechen',
      }
    : isHost
      ? {
          title: 'Spiel beenden?',
          body: 'Der Code gilt dann nicht mehr. Für ein neues Spiel müssen alle noch einmal beitreten.',
          confirm: 'Spiel beenden',
        }
      : {
          title: 'Spiel verlassen?',
          body: 'Mit dem Code oder QR-Code des Hosts kannst du jederzeit wieder beitreten.',
          confirm: 'Spiel verlassen',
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
            onStart={settings.mode === 'multi' ? createGame : startSingleRound}
            onJoin={() => setScreen('join')}
            onOpenHelp={() => setDialog('help')}
          />
        )}

        {screen === 'join' && (
          <JoinScreen
            key="join"
            versionMismatch={initial.versionMismatch}
            onJoin={joinByCode}
            onUpdate={() => onRequestUpdate?.()}
            onBack={() => setScreen('setup')}
          />
        )}

        {screen === 'seat' && multi && (
          <SeatScreen
            key="seat"
            session={multi}
            onChoose={(seat) => {
              setMulti({ ...multi, seat })
              setScreen('card')
            }}
            onBack={leaveGame}
          />
        )}

        {screen === 'lobby' && multi && (
          <LobbyScreen
            key="lobby"
            session={multi}
            onStart={() => setScreen('card')}
            onAbort={() => setDialog('abort')}
          />
        )}

        {screen === 'card' && multi && multiRound && (
          <OwnCardScreen
            key={`card-${multi.round}`}
            session={multi}
            round={multiRound}
            onContinue={
              isHost
                ? () => {
                    primeAudio()
                    setScreen('play')
                  }
                : undefined
            }
            onNextRound={isHost ? undefined : () => changeRound(1)}
            onPreviousRound={isHost ? undefined : () => changeRound(-1)}
            onShowInvite={isHost ? () => setDialog('invite') : undefined}
            onLeave={() => setDialog('abort')}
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
            onStart={() => {
              primeAudio()
              setScreen('play')
            }}
            onAbort={() => setDialog('abort')}
          />
        )}

        {screen === 'play' && activeRound && (
          <PlayScreen
            key={`play-${multi ? multi.round : roundNumber}`}
            round={activeRound}
            timerMinutes={timerMinutes}
            roundNumber={multi?.round}
            onShowCard={multi ? () => setDialog('peek') : undefined}
            onShowInvite={multi ? () => setDialog('invite') : undefined}
            onRequestReveal={() => setDialog('reveal')}
            onAbort={() => setDialog('abort')}
          />
        )}

        {screen === 'result' && activeRound && (
          <ResultScreen
            key="result"
            round={activeRound}
            onNewRound={multi ? () => changeRound(1) : startSingleRound}
            onChangeSettings={multi ? () => setDialog('abort') : () => setScreen('setup')}
            newRoundLabel={multi ? 'Nächste Runde' : undefined}
            settingsLabel={multi ? 'Spiel beenden' : undefined}
            note={
              multi
                ? `Danach tippen alle auf ihrem Handy auf „Nächste Runde“, bis überall Runde ${multi.round + 1} steht.`
                : undefined
            }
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

      <Sheet open={dialog === 'abort'} onClose={closeDialog} title={abortTexts.title}>
        <p className="mt-2 text-[1.0625rem] leading-snug text-ink/75">{abortTexts.body}</p>
        <div className="mt-6 space-y-2.5">
          <Button variant="danger" onClick={leaveGame}>
            {abortTexts.confirm}
          </Button>
          <Button variant="light" className="bg-mist! shadow-none!" onClick={closeDialog}>
            Weiterspielen
          </Button>
        </div>
      </Sheet>

      <Sheet open={dialog === 'invite' && multi !== null} onClose={closeDialog} title="Mitspieler einladen">
        <div className="mt-4">{multi && <InvitePanel session={multi} id="sheet" />}</div>
        <Button className="mt-1" onClick={closeDialog}>
          Fertig
        </Button>
      </Sheet>

      <Sheet open={dialog === 'peek' && multiRound !== null} onClose={closeDialog} title="Deine Karte">
        <div className="mt-4 h-[min(27rem,58dvh)]">
          {multi && multiRound && (
            <RoleCard player={multiRound.players[multi.seat ?? 0]} round={multiRound} hidden={false} />
          )}
        </div>
        <Button className="mt-4" onClick={closeDialog}>
          Verdecken
        </Button>
      </Sheet>
    </MotionConfig>
  )
}
