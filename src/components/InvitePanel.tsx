import { useState } from 'react'
import { categories } from '../data'
import { buildInviteLink, fingerprintText, type MultiSession } from '../game/multiplayer'
import { playerColor } from '../lib/ui'
import { Button, IconButton } from './Button'
import { ArrowLeftIcon, ArrowRightIcon, ShareIcon } from './icons'
import { QrCode } from './QrCode'
import { Segmented } from './Segmented'

type InviteKind = 'shared' | 'personal'

const kindOptions: ReadonlyArray<{ value: InviteKind; title: string; caption: string; ariaLabel: string }> = [
  { value: 'shared', title: 'Ein Code', caption: 'für alle', ariaLabel: 'Ein Code für alle' },
  { value: 'personal', title: 'Persönlich', caption: 'jeder seinen', ariaLabel: 'Persönliche QR-Codes' },
]

/** Adresse der App ohne Anhängsel – daran hängt der Beitrittslink. */
function appUrl(): string {
  return `${window.location.origin}${import.meta.env.BASE_URL}`
}

async function shareLink(url: string, text: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Impostor', text, url })
      return 'shared'
    }
    await navigator.clipboard.writeText(url)
    return 'copied'
  } catch (error) {
    // Abbrechen des Teilen-Dialogs ist kein Fehler.
    return error instanceof DOMException && error.name === 'AbortError' ? 'shared' : 'failed'
  }
}

interface InvitePanelProps {
  session: MultiSession
  /** Kennung für die gleitende Markierung – nötig, falls das Panel zweimal im Dokument steht */
  id: string
}

/**
 * Alles, was die Mitspieler zum Beitreten brauchen.
 *
 * „Ein Code“: ein QR-Code und der 6-stellige Code für alle – jeder wählt danach seinen Namen.
 * „Persönlich“: ein eigener QR-Code pro Spieler, in dem der Platz schon feststeht. So kann
 * niemand versehentlich oder absichtlich die Karte eines anderen öffnen.
 */
export function InvitePanel({ session, id }: InvitePanelProps) {
  const [kind, setKind] = useState<InviteKind>('shared')
  const [guest, setGuest] = useState(1)
  const [feedback, setFeedback] = useState<string | null>(null)

  const names = session.names ?? []
  const fingerprint = fingerprintText(categories)
  const link = (seat: number | null) => buildInviteLink(appUrl(), { code: session.code, seat, names, fingerprint })
  const guestCount = session.config.playerCount - 1
  const guestName = names[guest] ?? `Spieler ${guest + 1}`

  async function share(url: string, text: string) {
    const result = await shareLink(url, text)
    setFeedback(result === 'copied' ? 'Link kopiert.' : result === 'failed' ? 'Teilen hat nicht geklappt.' : null)
  }

  return (
    <div className="text-ink">
      <Segmented
        id={`invite-${id}`}
        ariaLabel="Art der Einladung"
        value={kind}
        options={kindOptions}
        onChange={(next) => {
          setKind(next)
          setFeedback(null)
        }}
        className="bg-mist! shadow-none!"
      />

      {kind === 'shared' ? (
        <div className="mt-4">
          <p className="text-center text-[0.9375rem] text-ink/60">Spielcode</p>
          <p
            data-testid="game-code"
            aria-label={`Spielcode ${session.code.split('').join(' ')}`}
            className="display mt-1 text-center text-6xl leading-none font-extrabold tracking-[0.12em] select-text"
          >
            {session.code}
          </p>

          <QrCode
            value={link(null)}
            label="QR-Code zum Beitreten"
            className="mx-auto mt-4 max-w-64 ring-1 ring-ink/10"
          />

          <p className="mt-4 text-[1.0625rem] leading-snug text-ink/75">
            Kamera auf den QR-Code halten – oder die Seite öffnen, „Mehrere Handys“ wählen, auf „Spiel
            beitreten“ tippen und den Code eingeben. Danach wählt jeder seinen Namen.
          </p>

          <ol className="mt-4 grid grid-cols-2 gap-x-3 gap-y-1.5" aria-label="Spieler und ihre Nummern">
            {Array.from({ length: session.config.playerCount }, (_, seat) => (
              <li key={seat} className="flex min-w-0 items-center gap-2 text-[0.9375rem]">
                <span
                  aria-hidden="true"
                  className="grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold"
                  style={{ backgroundColor: playerColor(seat) }}
                >
                  {seat + 1}
                </span>
                <span className="truncate font-medium">
                  <span className="sr-only">{seat + 1}: </span>
                  {names[seat] ?? `Spieler ${seat + 1}`}
                  {seat === 0 && <span className="font-normal text-ink/55"> (du)</span>}
                </span>
              </li>
            ))}
          </ol>

          <Button
            variant="light"
            className="mt-4 min-h-13! bg-mist! text-lg! shadow-none!"
            onClick={() => void share(link(null), 'Mach mit bei Impostor:')}
          >
            <ShareIcon className="size-5" />
            Link teilen
          </Button>
        </div>
      ) : (
        <div className="mt-4">
          <div className="flex items-center justify-between gap-3">
            <IconButton
              aria-label="Vorheriger Spieler"
              disabled={guest <= 1}
              className="bg-mist! text-ink! ring-0! disabled:opacity-35"
              onClick={() => setGuest((value) => Math.max(1, value - 1))}
            >
              <ArrowLeftIcon className="size-5" />
            </IconButton>
            <div className="min-w-0 text-center">
              <p className="text-[0.9375rem] text-ink/60">
                Nur für ({guest} von {guestCount})
              </p>
              <p className="display truncate text-4xl leading-tight font-extrabold" data-testid="personal-name">
                {guestName}
              </p>
            </div>
            <IconButton
              aria-label="Nächster Spieler"
              disabled={guest >= guestCount}
              className="bg-mist! text-ink! ring-0! disabled:opacity-35"
              onClick={() => setGuest((value) => Math.min(guestCount, value + 1))}
            >
              <ArrowRightIcon className="size-5" />
            </IconButton>
          </div>

          <QrCode
            value={link(guest)}
            label={`Persönlicher QR-Code für ${guestName}`}
            className="mx-auto mt-3 max-w-64 ring-1 ring-ink/10"
          />

          <p className="mt-4 text-[1.0625rem] leading-snug text-ink/75">
            Nur {guestName} scannt diesen Code. Das Handy ist dann fest mit diesem Namen verbunden – eine
            fremde Karte lässt sich damit nicht öffnen.
          </p>

          <Button
            variant="light"
            className="mt-4 min-h-13! bg-mist! text-lg! shadow-none!"
            onClick={() => void share(link(guest), `${guestName}, dein Platz bei Impostor:`)}
          >
            <ShareIcon className="size-5" />
            Link an {guestName} senden
          </Button>
        </div>
      )}

      <p role="status" className="mt-2 min-h-6 text-center text-[0.9375rem] font-medium text-royal">
        {feedback}
      </p>
    </div>
  )
}
