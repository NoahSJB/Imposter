import { useState } from 'react'
import { categories, findCategory } from '../data'
import { CODE_LENGTH, decodeGameCode, normalizeCodeInput } from '../game/multiplayer'
import { RANDOM_CATEGORY_ID } from '../types'
import { Button, IconButton } from './Button'
import { ArrowLeftIcon } from './icons'
import { Screen } from './Screen'

interface JoinScreenProps {
  /** true, wenn ein gescannter QR-Code zu einer anderen Version der App gehört */
  versionMismatch?: boolean
  onJoin: (code: string) => void
  onUpdate: () => void
  onBack: () => void
}

/** Beitritt per Code: sechs Zeichen eintippen, die der Host auf seinem Handy zeigt. */
export function JoinScreen({ versionMismatch = false, onJoin, onUpdate, onBack }: JoinScreenProps) {
  const [value, setValue] = useState('')
  const complete = value.length === CODE_LENGTH
  const decoded = complete ? decodeGameCode(value, categories) : null
  const config = decoded?.ok ? decoded.config : null
  const rejected = complete && !config

  const categoryName =
    config?.categoryId === RANDOM_CATEGORY_ID ? 'Zufall' : findCategory(config?.categoryId ?? '')?.name

  return (
    <Screen>
      <header>
        <IconButton aria-label="Zurück zu den Einstellungen" onClick={onBack}>
          <ArrowLeftIcon className="size-5" />
        </IconButton>
      </header>

      <h1 className="display mt-6 text-5xl font-extrabold">Spiel beitreten</h1>
      <p className="mt-3 max-w-[19rem] text-[1.0625rem] leading-snug text-white/85">
        Gib den Code ein, den der Host auf seinem Handy zeigt.
      </p>

      {versionMismatch && (
        <div role="alert" className="mt-5 rounded-panel bg-coral p-4 shadow-soft">
          <p className="text-[1.0625rem] leading-snug font-medium">
            Der gescannte QR-Code passt nicht zu dieser Version der App. Aktualisiere sie – danach geht es
            automatisch weiter.
          </p>
          <Button variant="light" className="mt-3 min-h-13! text-lg!" onClick={onUpdate}>
            App aktualisieren
          </Button>
        </div>
      )}

      <form
        className="mt-6"
        onSubmit={(event) => {
          event.preventDefault()
          if (decoded?.ok) onJoin(decoded.code)
        }}
      >
        <input
          type="text"
          inputMode="text"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          aria-label="Spielcode"
          aria-invalid={rejected}
          aria-describedby="code-status"
          placeholder="ABC123"
          value={value}
          onChange={(event) => setValue(normalizeCodeInput(event.target.value))}
          className="display h-20 w-full rounded-panel bg-white pl-[0.3em] text-center text-5xl font-extrabold tracking-[0.3em] text-ink uppercase shadow-card placeholder:text-ink/20"
        />

        <p id="code-status" role="status" className="mt-3 min-h-12 text-[1.0625rem] leading-snug text-white/85">
          {config && (
            <>
              Gefunden: {config.playerCount} Spieler, {config.impostorCount} Impostor, Kategorie{' '}
              {categoryName}.
            </>
          )}
          {rejected && (
            <>
              Diesen Code gibt es nicht. Prüf die Eingabe.{' '}
              <button type="button" className="font-semibold underline underline-offset-2" onClick={onUpdate}>
                Stimmt alles? Dann App aktualisieren.
              </button>
            </>
          )}
        </p>

        <Button type="submit" className="mt-3" disabled={!config}>
          Beitreten
        </Button>
      </form>

      <p className="mt-8 rounded-panel bg-white/12 p-4 text-[1.0625rem] leading-snug text-white/90 ring-1 ring-inset ring-white/20">
        Schneller geht es mit dem QR-Code: Halte deine Handykamera darauf. Dann siehst du auch die Namen
        der anderen.
      </p>
    </Screen>
  )
}
