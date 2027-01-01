# Impostor

Das Partyspiel für die Runde am Tisch: Alle sehen denselben geheimen Begriff – nur die Impostor nicht. Sie müssen sich durchbluffen, ohne aufzufliegen. Gespielt wird mit einem Handy, das herumgeht, oder mit dem eigenen Handy für jeden.

**▶ Jetzt spielen: <https://noahsjb.github.io/Imposter/>**

![Vier Ansichten der App: Einstellungen, Spiel mit Code und QR-Code, geheimer Begriff und Timer](docs/vorschau.jpg)

- Für 3 bis 20 Personen
- Zwei Spielmodi: ein Handy wird herumgereicht – oder jeder tritt mit dem eigenen Handy per Code bzw. QR-Code bei und sieht nur seine eigene Karte
- Optionaler Timer pro Runde (1 bis 15 Minuten)
- 9 Kategorien mit über 1.000 Begriffen, jeder mit drei Hinweiswörtern für die Impostor
- Schwierigkeit einstellbar: Die Impostor bekommen 1, 2 oder 3 Hinweise
- Läuft komplett im Browser: keine Anmeldung, kein Server, keine Werbung – auch der Modus mit mehreren Handys
- Als App installierbar und danach auch ohne Internet spielbar

## Spielanleitung

1. **Einstellen:** Wählt ganz oben den Spielmodus, dann wie viele mitspielen und wie viele Impostor es gibt. Tragt eure Namen ein, sucht eine Kategorie aus (oder „Zufall“), legt fest, ob die Impostor 1, 2 oder 3 Hinweise bekommen, und schaltet bei Bedarf den Timer ein.
2. **Karten ansehen (ein Handy):** Das Handy geht in der angezeigten Reihenfolge herum – sie wird jede Runde neu ausgelost. Wer dran ist, wischt seine Karte nach oben, merkt sich den Inhalt und tippt auf „Weiter“ – das verdeckt alles für die nächste Person.
   - Normale Spieler sehen den **geheimen Begriff**.
   - Impostor sehen, dass sie Impostor sind, wer ihre Mitstreiter sind und – je nach Einstellung – **ein bis drei Hinweiswörter**.
3. **Spiel starten:** Das Handy kommt in die Mitte, die App lost aus, wer anfängt. Mit Timer läuft jetzt der Countdown; ist er abgelaufen, raten die Impostor den Begriff – oder alle stimmen ab.
4. **Reden:** Reihum nennt jeder ein Wort, das zum Begriff passt – deutlich genug, um nicht verdächtig zu wirken, aber vage genug, um den Begriff nicht zu verraten. Die Impostor raten und bluffen mit.
5. **Abstimmen und auflösen:** Diskutiert, wen ihr für einen Impostor haltet, stimmt ab und tippt auf „Auflösen“.

**Wer gewinnt?** Die Gruppe, wenn sie alle Impostor enttarnt. Die Impostor, wenn sie unentdeckt bleiben – oder den Begriff erraten, nachdem sie aufgeflogen sind.

Begriffe wiederholen sich nicht: Erst wenn eine Kategorie komplett durchgespielt ist, beginnt sie von vorn.

### Mit mehreren Handys

1. Der **Host** wählt „Mehrere Handys“, stellt alles ein (sein eigener Name steht an erster Stelle) und tippt auf „Spiel erstellen“. Sein Handy zeigt einen 6-stelligen Code und einen QR-Code.
2. Die **anderen** treten bei – auf einem von drei Wegen:
   - **QR-Code für alle** scannen und den eigenen Namen antippen,
   - **persönlichen QR-Code** scannen (einer pro Spieler): Das Handy ist dann fest diesem Namen zugeordnet, eine fremde Karte lässt sich nicht öffnen,
   - die Seite öffnen, „Mehrere Handys“ → „Spiel beitreten“ wählen und den **Code eintippen**. Dabei kennt das Handy nur Platznummern statt Namen.
3. Jeder wischt auf dem eigenen Handy die eigene Karte hoch und kann sie während der Runde jederzeit noch einmal ansehen.
4. Startspieler, Timer und Auflösung zeigt das Handy des Hosts. Für die nächste Runde tippt der Host auf „Nächste Runde“, danach alle anderen auf ihrem Handy – überall muss dieselbe Rundennummer stehen.

## Als App installieren

- **iPhone/iPad (Safari):** „Teilen“ → „Zum Home-Bildschirm“
- **Android (Chrome):** Menü → „App installieren“, oder in der App unter „?“ auf „App installieren“ tippen

Danach startet Impostor im Vollbild und funktioniert auch im Flugmodus.

## Kategorien

| Kategorie | Datei |
| --- | --- |
| 🔥 Trends | `src/data/categories/trends.json` |
| 🌶️ Spicy | `src/data/categories/spicy.json` |
| 🎬 Filme & Serien | `src/data/categories/filme-serien.json` |
| 🦸 Superhelden | `src/data/categories/superhelden.json` |
| 🏷️ Marken | `src/data/categories/marken.json` |
| 🤙 Jugendwörter | `src/data/categories/jugendwoerter.json` |
| 📻 Boomerwörter | `src/data/categories/boomerwoerter.json` |
| 📱 Gen Z | `src/data/categories/gen-z.json` |
| 🚩 Dating Red Flags | `src/data/categories/dating-red-flags.json` |

### Begriffe ergänzen oder eine Kategorie hinzufügen

Jede Kategorie ist eine eigene JSON-Datei. Ein Begriff besteht aus dem Wort und genau drei Hinweisen:

```json
{ "word": "Dubai-Schokolade", "hints": ["Pistazie", "Engelshaar", "Knusprig"] }
```

Sind weniger als drei Hinweise eingestellt, wählt die App pro Runde zufällig aus diesen dreien aus.

**Ein Begriff ist immer genau ein Begriff**, den die Impostor erraten können: ein einzelnes Wort (auch mit Bindestrich, z. B. „One-Night-Stand“) oder ein fester Ausdruck aus höchstens zwei Wörtern („Blind Date“, „Flotter Dreier“). Beschreibungen und Sätze wie „Dusche zu zweit“ gehören nicht hinein. Die Ausnahme sind Eigennamen und Titel – Filme, Figuren, Marken – in Kategorien mit `"properNames": true`: „Der Herr der Ringe“ ist ein Name und darf deshalb länger sein.

Für eine neue Kategorie genügt eine weitere Datei im selben Ordner – sie erscheint automatisch in der Auswahl:

```json
{
  "id": "essen",
  "name": "Essen",
  "emoji": "🍕",
  "tagline": "Alles, was satt macht",
  "order": 10,
  "colors": ["#F97316", "#DC2626"],
  "words": [{ "word": "Pizza", "hints": ["Karton", "Neapel", "Steinofen"] }]
}
```

Die `id` muss dem Dateinamen entsprechen (`essen.json`). `npm test` prüft alle Dateien: mindestens 100 Begriffe, keine Dubletten, drei verschiedene Hinweise, kein Hinweis darf den Begriff enthalten – und jeder Begriff muss die Ein-Begriff-Regel oben erfüllen.

## Mehrere Handys ohne Server – wie das geht

GitHub Pages liefert nur Dateien aus und kann keine Nachrichten zwischen Handys weiterreichen. Deshalb tauschen die Handys gar nichts aus. Stattdessen ist der **Spielcode der Bauplan der Partie**:

- Die 6 Zeichen (30 Bit) enthalten die Einstellungen (Spielerzahl, Impostor, Hinweise, Kategorie), eine Zufallszahl und vier Prüfbits.
- Aus Code und Rundennummer berechnet jedes Handy mit einem festen Zufallsgenerator exakt dieselbe Runde: Begriff, Impostor, Hinweise, Startspieler ([`src/game/multiplayer.ts`](src/game/multiplayer.ts)).
- Angezeigt wird immer nur die Karte des Spielers, dem das Handy beim Beitritt zugeordnet wurde.
- Der QR-Code enthält einen Link mit Code, Namen und – beim persönlichen QR-Code – dem festen Platz.
- Ein Fingerabdruck der Begriffslisten stellt sicher, dass alle dieselbe Version der App verwenden. Passt er nicht, fordert die App zum Aktualisieren auf, statt unterschiedliche Begriffe zu zeigen.

Das funktioniert auch im Flugmodus. Die Grenzen: Es gibt keinen Live-Abgleich (der Host sieht nicht, wer beigetreten ist), und technisch könnte jedes Handy alles berechnen – die App zeigt es nur nicht an. Wer es genau nimmt, nutzt die persönlichen QR-Codes.

## Entwicklung

Voraussetzung: Node.js 20.19 oder neuer.

```bash
npm install
npm run dev        # Entwicklungsserver: http://localhost:5173/Imposter/
npm test           # Tests für Spiellogik und Begriffslisten
npm run lint       # Linter
npm run build      # Produktions-Build nach dist/
npm run preview    # Build lokal ansehen: http://localhost:4173/Imposter/
npm run test:e2e   # kompletter Spieldurchlauf in Chrome (vorher „npm run build“)
```

Der End-to-End-Test spielt mehrere Runden mit echter Touch-Geste durch und prüft Rollenverteilung, die zufällige Reihenfolge, die Hinweis-Einstellung (1, 2 und 3), den Timer, Auflösung, LocalStorage und den Offline-Start. Für den Mehr-Handy-Modus simuliert er fünf Handys, liest die QR-Codes mit einem echten QR-Decoder und vergleicht, ob alle dieselbe Runde sehen. Er braucht ein installiertes Google Chrome; mit `E2E_BASE_URL=https://noahsjb.github.io/Imposter/ npm run test:e2e` läuft er gegen die veröffentlichte Seite.

### Projektstruktur

```
src/
├── data/
│   ├── categories/      Begriffe, eine JSON-Datei pro Kategorie
│   ├── index.ts         lädt alle Kategorien automatisch
│   └── data.test.ts     prüft die Begriffslisten
├── game/
│   ├── logic.ts         Rollen verteilen, Begriff ziehen, Reihenfolge mischen, Einstellungen prüfen
│   ├── multiplayer.ts   Spielcode, Beitrittslink und Rundenberechnung für mehrere Handys
│   ├── random.ts        Zufall (Web Crypto) und Mischen
│   ├── storage.ts       Einstellungen und gespielte Begriffe im LocalStorage
│   └── *.test.ts
├── components/          Ansichten (Setup, Reveal, Play, Result, Lobby, Join, OwnCard …) und Bausteine
├── lib/                 kleine Helfer (Farben, Textgrößen, Installation)
├── pwa.ts               Service Worker: Updates nur zwischen zwei Runden
├── App.tsx              Ablaufsteuerung zwischen den Ansichten
└── index.css            Design-Tokens (Farben, Schrift, Schatten)
e2e/                     End-to-End-Test
design/                  SVG-Vorlagen der App-Icons (scripts/generate-icons.sh)
.github/workflows/       automatisches Deployment
```

### Technik

React 19, TypeScript, Vite, Tailwind CSS 4 und Framer Motion. Die PWA (Manifest, Service Worker, Offline-Cache) erzeugt `vite-plugin-pwa`. Es gibt kein Backend: Einstellungen, Namen und bereits gespielte Begriffe liegen ausschließlich im LocalStorage des Geräts.

## Deployment

Jeder Push auf `main` startet den Workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml): Er prüft den Code (Linter, Tests), baut die App und schreibt das Ergebnis auf den Branch `gh-pages`. GitHub Pages veröffentlicht diesen Branch unter <https://noahsjb.github.io/Imposter/>.

Einmalige Einstellung im Repository (falls noch nicht aktiv): **Settings → Pages → Build and deployment → Source: „Deploy from a branch“, Branch `gh-pages`, Ordner `/ (root)`**.

Der Basispfad `/Imposter/` steht in [`vite.config.ts`](vite.config.ts) und muss dem Repository-Namen entsprechen. Für einen anderen Ablageort lässt er sich beim Bauen überschreiben: `BASE_PATH=/ npm run build`.
