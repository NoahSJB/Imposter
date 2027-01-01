// End-to-End-Test: spielt komplette Runden in einem echten Chrome mit Touch-Emulation durch –
// im Ein-Handy-Modus und mit mehreren simulierten Handys.
//
//   npm run build && npm run test:e2e
//
// Startet selbst einen Vorschau-Server. Mit E2E_BASE_URL lässt sich stattdessen eine bereits
// laufende Instanz prüfen, z. B. die veröffentlichte Seite:
//   E2E_BASE_URL=https://noahsjb.github.io/Imposter/ npm run test:e2e
// Screenshots landen in e2e/screenshots/.

import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import jsQR from 'jsqr'
import { chromium } from 'playwright-core'
import { PNG } from 'pngjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const shots = join(root, 'e2e', 'screenshots')
const PORT = 4173
const externalUrl = process.env.E2E_BASE_URL
const baseUrl = externalUrl ?? `http://localhost:${PORT}/Imposter/`
const CATEGORY_NAMES = [
  'Trends',
  'Spicy',
  'Filme & Serien',
  'Superhelden',
  'Marken',
  'Jugendwörter',
  'Boomerwörter',
  'Gen Z',
  'Dating Red Flags',
]

mkdirSync(shots, { recursive: true })

let server
if (!externalUrl) {
  server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], {
    cwd: root,
    stdio: 'ignore',
  })
  await waitForServer(baseUrl)
}

const browser = await chromium.launch({
  channel: process.env.CHROME_PATH ? undefined : 'chrome',
  executablePath: process.env.CHROME_PATH,
  args: ['--no-sandbox'],
})

/** Fehler aus allen simulierten Handys – am Ende muss die Liste leer sein. */
const errors = []

let failed = false
try {
  const phone = await newPhone('Ein Handy')
  await testSinglePhone(phone)
  await testTimer()
  await testMultiPhone()
  await testPwa(phone)
  assert.deepEqual(errors, [], 'keine Fehler in der Browser-Konsole')
  console.log('\n✅ Alle Spielabläufe erfolgreich getestet.')
} catch (error) {
  failed = true
  console.error('\n❌ Test fehlgeschlagen:\n', error)
} finally {
  await browser.close()
  server?.kill()
}
process.exit(failed ? 1 : 0)

// ═════════════════════════════════════════════════════════════════════════════════════════════
// Ein Handy wird herumgereicht
// ═════════════════════════════════════════════════════════════════════════════════════════════

async function testSinglePhone({ page }) {
  // ── Einstellungen ──────────────────────────────────────────────────────────────────────────
  step('Einstellungen: Standardwerte, Grenzen und Eingaben')
  await expectText(page.getByRole('heading', { level: 1 }), 'Impostor')
  assert.equal(await page.locator('html').getAttribute('lang'), 'de')
  const categoryGroup = page.getByRole('radiogroup', { name: "Worum geht's?" })
  assert.equal(await categoryGroup.getByRole('radio').count(), 10, '9 Kategorien + Zufall')
  assert.equal(await page.getByRole('radiogroup', { name: 'Wie viele Hinweise?' }).getByRole('radio').count(), 3)
  assert.equal(await checkedOption(page, 'Wie viele Hinweise?'), '2 Hinweise', 'Standard sind zwei Hinweise')
  assert.equal(await checkedOption(page, 'Spielmodus'), 'Ein Handy', 'Standard ist der Ein-Handy-Modus')
  assert.equal(await page.getByRole('switch', { name: 'Timer' }).getAttribute('aria-checked'), 'false', 'Timer ist standardmäßig aus')
  assert.equal(await page.getByRole('button', { name: 'Spiel beitreten' }).count(), 0)

  // Der Spielmodus steht ganz oben – vor allen anderen Einstellungen.
  const modeTop = (await page.getByRole('radiogroup', { name: 'Spielmodus' }).boundingBox()).y
  const playersTop = (await page.getByRole('group', { name: 'Spieler', exact: true }).boundingBox()).y
  assert.ok(modeTop < playersTop, 'Spielmodus steht über der Spielerzahl')

  for (const name of CATEGORY_NAMES) {
    await page.getByRole('radio', { name: new RegExp(`^${escapeRegExp(name)} \\d+ Begriffe$`) }).waitFor()
  }
  assert.equal(await count(page, 'Spieler'), 4)
  assert.equal(await count(page, 'Impostor'), 1)
  await shot(page, '01-einstellungen')

  // Bei 4 Spielern ist nur 1 Impostor möglich.
  assert.ok(await page.getByRole('button', { name: 'Impostor: einer mehr' }).isDisabled())

  // Hoch auf 7 Spieler → bis zu 3 Impostor.
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Spieler: einer mehr' }).tap()
  assert.equal(await count(page, 'Spieler'), 7)
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Impostor: einer mehr' }).tap()
  assert.equal(await count(page, 'Impostor'), 3)
  assert.ok(await page.getByRole('button', { name: 'Impostor: einer mehr' }).isDisabled())

  // Zurück auf 5 Spieler → Impostor werden automatisch auf 2 begrenzt.
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Spieler: einer weniger' }).tap()
  assert.equal(await count(page, 'Spieler'), 5)
  assert.equal(await count(page, 'Impostor'), 2)
  assert.equal(await page.getByRole('textbox').count(), 5)

  const entered = ['Anna', 'Ben', 'Cem', '', 'Anna'] // leer → „Spieler 4“, doppelt → „Anna 2“
  for (const [i, name] of entered.entries()) {
    if (name) await page.getByLabel(`Name von Spieler ${i + 1}`, { exact: true }).fill(name)
  }
  const fivePlayers = ['Anna', 'Ben', 'Cem', 'Spieler 4', 'Anna 2']

  await page.getByRole('radio', { name: /Marken/ }).tap()
  assert.equal(await page.getByRole('radio', { name: /Marken/ }).getAttribute('aria-checked'), 'true')
  await shot(page, '02-einstellungen-ausgefuellt')

  await page.getByRole('button', { name: 'Spielregeln anzeigen' }).tap()
  await page.getByRole('dialog', { name: 'So wird gespielt' }).waitFor()
  await settle(page)
  await shot(page, '03-spielregeln')
  await page.getByRole('button', { name: 'Verstanden' }).tap()
  await page.getByRole('dialog').waitFor({ state: 'detached' })

  // ── LocalStorage ───────────────────────────────────────────────────────────────────────────
  step('LocalStorage: Einstellungen und Namen bleiben nach dem Neuladen erhalten')
  await page.reload()
  assert.equal(await count(page, 'Spieler'), 5)
  assert.equal(await count(page, 'Impostor'), 2)
  assert.equal(await page.getByLabel('Name von Spieler 2', { exact: true }).inputValue(), 'Ben')
  assert.equal(await page.getByRole('radio', { name: /Marken/ }).getAttribute('aria-checked'), 'true')

  // ── Karten aufdecken ───────────────────────────────────────────────────────────────────────
  step('Rollenverteilung: jede Karte aufdecken, prüfen und wieder verdecken')
  await page.getByRole('button', { name: "Los geht's" }).tap()
  const first = await passPhoneAround(page, fivePlayers, { impostors: 2, screenshots: true })

  step('Spielstart: zufälliger Startspieler')
  await page.getByRole('heading', { name: 'Alle wissen Bescheid' }).waitFor()
  await settle(page)
  await shot(page, '07-alle-bereit')
  await page.getByRole('button', { name: 'Spiel starten' }).tap()
  const starter = page.locator('[data-testid=starter][data-settled=true]')
  await starter.waitFor({ timeout: 8000 })
  assert.ok(fivePlayers.includes((await starter.textContent()).trim()), 'Startspieler ist ein Mitspieler')
  await expectText(page.getByText(/Spieler, davon/), '5 Spieler, davon 2 Impostor')
  assert.equal(await page.locator('[data-testid=countdown]').count(), 0, 'ohne Timer-Einstellung läuft kein Countdown')
  await settle(page)
  await shot(page, '08-runde-laeuft')

  step('Auflösung: Sicherheitsabfrage lässt sich abbrechen und bestätigen')
  await page.getByRole('button', { name: 'Auflösen', exact: true }).tap()
  await page.getByRole('dialog', { name: 'Wirklich auflösen?' }).waitFor()
  await settle(page)
  await shot(page, '09-sicherheitsabfrage')
  await page.getByRole('button', { name: 'Noch nicht' }).tap()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  assert.equal(await page.locator('[data-testid=result-word]').count(), 0, 'noch nicht aufgelöst')

  await page.getByRole('button', { name: 'Auflösen', exact: true }).tap()
  await page.getByRole('button', { name: 'Ja, auflösen' }).tap()
  await expectText(page.locator('[data-testid=result-word]'), first.word)
  const resultImpostors = (await page.locator('[data-testid=result-impostors]').textContent()).trim()
  for (const name of first.impostors) assert.ok(resultImpostors.includes(name), `${name} wird als Impostor genannt`)
  await expectText(page.locator('[data-testid=result-hints]'), joinList(first.hints))
  await page.getByText('Die Hinweise waren').waitFor()
  await settle(page)
  await shot(page, '10-aufloesung')

  // ── Weitere Runden: neuer Begriff, neue Reihenfolge ────────────────────────────────────────
  step('Neue Runden: anderer Begriff und jedes Mal eine andere Reihenfolge beim Herumreichen')
  const words = [first.word]
  const orders = [first.order]
  for (let roundNo = 2; roundNo <= 6; roundNo++) {
    await page.getByRole('button', { name: 'Neue Runde' }).tap()
    const result = await passPhoneAround(page, fivePlayers, { impostors: 2 })
    assert.ok(!words.includes(result.word), `Begriff „${result.word}“ darf sich nicht wiederholen`)
    assert.notDeepEqual(result.order, orders.at(-1), 'Reihenfolge unterscheidet sich von der vorigen Runde')
    words.push(result.word)
    orders.push(result.order)
    await finishRound(page)
    await expectText(page.locator('[data-testid=result-word]'), result.word)
  }
  const distinctOrders = new Set(orders.map((order) => order.join(' → ')))
  assert.ok(distinctOrders.size >= 5, `sechs Runden, mindestens fünf verschiedene Reihenfolgen (waren ${distinctOrders.size})`)
  assert.ok(new Set(orders.map((order) => order[0])).size >= 2, 'nicht immer fängt derselbe an')
  console.log(`     Begriffe: ${words.join(' · ')}`)
  for (const [i, order] of orders.entries()) console.log(`     Reihenfolge Runde ${i + 1}: ${order.join(' → ')}`)

  // ── Andere Einstellungen ───────────────────────────────────────────────────────────────────
  step('Einstellungen ändern: zurück zur Startseite, Namen bleiben erhalten')
  await page.getByRole('button', { name: 'Einstellungen ändern' }).tap()
  await page.getByRole('heading', { level: 1, name: 'Impostor' }).waitFor()
  assert.equal(await page.getByLabel('Name von Spieler 1', { exact: true }).inputValue(), 'Anna')
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Spieler: einer weniger' }).tap()
  assert.equal(await count(page, 'Spieler'), 3)
  assert.equal(await count(page, 'Impostor'), 1)
  await page.getByRole('radio', { name: /Dating Red Flags/ }).tap()
  const threePlayers = ['Anna', 'Ben', 'Cem']

  for (const option of ['3 Hinweise', '1 Hinweis', '3 Hinweise']) {
    await page.getByRole('radio', { name: option, exact: true }).tap()
    assert.equal(await checkedOption(page, 'Wie viele Hinweise?'), option)
  }
  await settle(page)
  await shot(page, '12-hinweise-einstellung')

  step('Wischgeste: kurzes Wischen deckt nichts auf, Tastatur als Alternative')
  await page.getByRole('button', { name: "Los geht's" }).tap()
  const cover = page.locator('[data-testid=cover-card]')
  await page.locator('[data-testid=cover-name]').waitFor()
  await settle(page)
  await swipeUp(page, cover, 50)
  await page.waitForTimeout(600)
  assert.equal(await page.getByRole('button', { name: 'Weiter' }).count(), 0, 'kurzes Wischen deckt nicht auf')
  await assertCovered(page)

  await cover.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Weiter' }).waitFor()
  await settle(page)
  await assertNoOverflow(page, '[data-testid=role-card]')
  await shot(page, '11-karte-per-tastatur')

  step('Abbrechen: Rückfrage, danach zurück zu den Einstellungen')
  await page.getByRole('button', { name: 'Runde abbrechen' }).tap()
  await page.getByRole('dialog', { name: 'Runde abbrechen?' }).waitFor()
  await page.getByRole('button', { name: 'Weiterspielen' }).tap()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await page.getByRole('button', { name: 'Weiter' }).waitFor()
  await page.getByRole('button', { name: 'Runde abbrechen' }).tap()
  await page.getByRole('dialog', { name: 'Runde abbrechen?' }).getByRole('button', { name: 'Runde abbrechen' }).tap()
  await page.getByRole('heading', { level: 1, name: 'Impostor' }).waitFor()

  step('Kleinste Runde mit drei Hinweisen: 3 Spieler, 1 Impostor ohne Teamkollegen')
  await page.getByRole('button', { name: "Los geht's" }).tap()
  const three = await passPhoneAround(page, threePlayers, {
    impostors: 1,
    hints: 3,
    impostorShot: '13-impostor-drei-hinweise',
  })
  await finishRound(page)
  await expectText(page.locator('[data-testid=result-hints]'), joinList(three.hints))

  step('Ein Hinweis: Einstellung bleibt nach dem Neuladen erhalten und gilt für die nächste Runde')
  await page.getByRole('button', { name: 'Einstellungen ändern' }).tap()
  await page.getByRole('radio', { name: '1 Hinweis', exact: true }).tap()
  await page.reload()
  assert.equal(await checkedOption(page, 'Wie viele Hinweise?'), '1 Hinweis')
  await page.getByRole('button', { name: "Los geht's" }).tap()
  const one = await passPhoneAround(page, threePlayers, {
    impostors: 1,
    hints: 1,
    impostorShot: '14-impostor-ein-hinweis',
  })
  await finishRound(page)
  await expectText(page.locator('[data-testid=result-hints]'), one.hints[0])
  await page.getByText('Der Hinweis war').waitFor()
  await page.getByRole('button', { name: 'Einstellungen ändern' }).tap()
  await page.getByRole('heading', { level: 1, name: 'Impostor' }).waitFor()
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// Timer
// ═════════════════════════════════════════════════════════════════════════════════════════════

async function testTimer() {
  step('Timer: einschalten, Minuten per Schieberegler, Einstellung bleibt gespeichert')
  const { context, page } = await newPhone('Timer', { timeTravel: true })

  const timerSwitch = page.getByRole('switch', { name: 'Timer' })
  assert.equal(await page.locator('#timer-minutes').count(), 0, 'Schieberegler erscheint erst bei eingeschaltetem Timer')
  await timerSwitch.tap()
  assert.equal(await timerSwitch.getAttribute('aria-checked'), 'true')
  const slider = page.locator('#timer-minutes')
  await slider.waitFor()
  assert.equal(await slider.inputValue(), '5', 'voreingestellt sind fünf Minuten')
  assert.equal(await slider.getAttribute('min'), '1')
  assert.equal(await slider.getAttribute('max'), '15')
  await slider.fill('12')
  await expectText(page.locator('[data-testid=timer-minutes]'), '12')
  await settle(page)
  await page.getByRole('heading', { name: 'Timer' }).scrollIntoViewIfNeeded()
  await shot(page, '24-timer-einstellung')
  await slider.fill('2')
  await expectText(page.locator('[data-testid=timer-minutes]'), '2')

  await page.reload()
  assert.equal(await page.getByRole('switch', { name: 'Timer' }).getAttribute('aria-checked'), 'true')
  assert.equal(await page.locator('#timer-minutes').inputValue(), '2')

  step('Timer: Countdown läuft, lässt sich anhalten und meldet das Ende der Runde')
  for (let i = 0; i < 1; i++) await page.getByRole('button', { name: 'Spieler: einer weniger' }).tap()
  await page.getByRole('button', { name: "Los geht's" }).tap()
  await passPhoneAround(page, ['Spieler 1', 'Spieler 2', 'Spieler 3'], { impostors: 1 })
  await page.getByRole('button', { name: 'Spiel starten' }).tap()

  const countdown = page.locator('[data-testid=countdown]')
  const time = page.locator('[data-testid=countdown-time]')
  await page.locator('[data-testid=countdown][data-state=running]').waitFor({ timeout: 8000 })
  const startSeconds = toSeconds(await time.textContent())
  assert.ok(startSeconds <= 120 && startSeconds >= 117, `Countdown beginnt bei zwei Minuten (war ${startSeconds} s)`)
  await settle(page)
  await shot(page, '22-timer-laeuft')

  await jump(page, 30_000)
  await page.waitForTimeout(400)
  const afterThirty = toSeconds(await time.textContent())
  assert.ok(afterThirty <= 90 && afterThirty >= 86, `nach 30 Sekunden stehen noch rund 1:30 (waren ${afterThirty} s)`)

  // Anhalten: Die Zeit bleibt stehen, auch wenn die Uhr weiterläuft.
  await page.getByRole('button', { name: 'Timer anhalten' }).tap()
  await page.locator('[data-testid=countdown][data-state=paused]').waitFor()
  const pausedAt = toSeconds(await time.textContent())
  await jump(page, 45_000)
  await page.waitForTimeout(400)
  assert.equal(toSeconds(await time.textContent()), pausedAt, 'angehaltener Timer zählt nicht weiter')
  await page.getByRole('button', { name: 'Timer fortsetzen' }).tap()
  await page.locator('[data-testid=countdown][data-state=running]').waitFor()

  // Restzeit ablaufen lassen.
  await jump(page, (pausedAt + 2) * 1000)
  await page.locator('[data-testid=countdown][data-state=done]').waitFor({ timeout: 5000 })
  await page.getByRole('heading', { name: 'Zeit um!' }).waitFor()
  assert.match(await countdown.innerText(), /stimmt ihr ab/)
  await settle(page)
  await shot(page, '23-zeit-um')

  // Auflösen funktioniert danach wie gewohnt.
  await page.getByRole('button', { name: 'Auflösen', exact: true }).tap()
  await page.getByRole('button', { name: 'Ja, auflösen' }).tap()
  await page.locator('[data-testid=result-word]').waitFor()
  await context.close()
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// Mehrere Handys: Host erstellt, die anderen treten per Code und QR-Code bei
// ═════════════════════════════════════════════════════════════════════════════════════════════

async function testMultiPhone() {
  step('Mehrere Handys: Host erstellt ein Spiel und bekommt Code und QR-Code')
  const names = ['Anna', 'Ben', 'Jürgen', 'Zoë', 'Emil']
  const host = await newPhone('Host Anna')
  await host.page.getByRole('radio', { name: 'Mehrere Handys', exact: true }).tap()
  assert.equal(await checkedOption(host.page, 'Spielmodus'), 'Mehrere Handys')
  await host.page.getByRole('button', { name: 'Spiel beitreten' }).waitFor()
  await host.page.getByRole('button', { name: 'Spieler: einer mehr' }).tap()
  await host.page.getByRole('button', { name: 'Impostor: einer mehr' }).tap()
  for (const [i, name] of names.entries()) {
    await host.page.getByLabel(`Name von Spieler ${i + 1}`, { exact: true }).fill(name)
  }
  await host.page.getByRole('radio', { name: /Superhelden/ }).tap()
  await host.page.evaluate(() => window.scrollTo(0, 0))
  await settle(host.page)
  await shot(host.page, '15-modus-mehrere-handys')
  await host.page.getByRole('button', { name: 'Spiel erstellen' }).tap()
  await host.page.getByRole('heading', { name: 'Spiel erstellt' }).waitFor()

  const code = (await host.page.locator('[data-testid=game-code]').textContent()).trim()
  assert.match(code, /^[0-9A-HJKMNP-TV-Z]{6}$/, 'Code besteht aus 6 Buchstaben und Ziffern')
  await settle(host.page)
  await shot(host.page, '16-lobby')

  // Der QR-Code muss für eine echte Kamera lesbar sein: Bild aufnehmen und dekodieren.
  const sharedQr = host.page.locator('[data-testid=qr-code]')
  const sharedLink = await decodeQr(sharedQr)
  assert.equal(sharedLink, await sharedQr.getAttribute('data-value'))
  assert.ok(sharedLink.startsWith(`${baseUrl}#j=${code}..`), 'gemeinsamer QR-Code führt auf die Seite und enthält den Code')
  for (const name of names) assert.ok(decodeURIComponent(sharedLink).includes(name), `Link enthält ${name}`)

  // Persönliche QR-Codes: einer pro Mitspieler, der Host selbst braucht keinen.
  await host.page.getByRole('radio', { name: 'Persönliche QR-Codes', exact: true }).tap()
  await expectText(host.page.locator('[data-testid=personal-name]'), 'Ben')
  assert.ok(await host.page.getByRole('button', { name: 'Vorheriger Spieler' }).isDisabled())
  const personalLinks = {}
  for (const [i, name] of names.slice(1).entries()) {
    await expectText(host.page.locator('[data-testid=personal-name]'), name)
    await host.page.waitForTimeout(150)
    const link = await decodeQr(host.page.locator('[data-testid=qr-code]'))
    assert.ok(link.startsWith(`${baseUrl}#j=${code}.${i + 1}.`), `persönlicher Code von ${name} enthält Platz ${i + 1}`)
    personalLinks[name] = link
    if (name === 'Zoë') {
      await settle(host.page)
      await shot(host.page, '17-lobby-persoenlich')
    }
    if (i < names.length - 2) await host.page.getByRole('button', { name: 'Nächster Spieler' }).tap()
  }
  assert.ok(await host.page.getByRole('button', { name: 'Nächster Spieler' }).isDisabled())
  assert.equal(new Set(Object.values(personalLinks)).size, 4, 'jeder Mitspieler hat einen eigenen Link')

  // ── Beitritt auf drei Wegen ────────────────────────────────────────────────────────────────
  step('Beitritt per getipptem Code: Tippfehler werden erkannt, danach Platz nach Nummer wählen')
  const ben = await newPhone('Ben (Code)')
  await ben.page.getByRole('radio', { name: 'Mehrere Handys', exact: true }).tap()
  await ben.page.getByRole('button', { name: 'Spiel beitreten' }).tap()
  await ben.page.getByRole('heading', { name: 'Spiel beitreten' }).waitFor()
  const codeInput = ben.page.getByRole('textbox', { name: 'Spielcode' })
  assert.ok(await ben.page.getByRole('button', { name: 'Beitreten' }).isDisabled())

  // Einen falschen Code finden, den die App ablehnt (ein Zeichen vertauscht).
  let typoRejected = false
  for (const replacement of 'ZYXWV98765') {
    if (replacement === code[2]) continue
    await codeInput.fill(code.slice(0, 2) + replacement + code.slice(3))
    await ben.page.waitForTimeout(100)
    if ((await ben.page.getByText('Diesen Code gibt es nicht').count()) > 0) {
      typoRejected = true
      assert.ok(await ben.page.getByRole('button', { name: 'Beitreten' }).isDisabled())
      break
    }
  }
  assert.ok(typoRejected, 'ein Tippfehler im Code wird erkannt')

  // Richtig – aber klein geschrieben und mit Leerzeichen, wie man es eben eintippt.
  await codeInput.fill(` ${code.slice(0, 3).toLowerCase()} ${code.slice(3).toLowerCase()}`)
  assert.equal(await codeInput.inputValue(), code)
  await ben.page.getByText('Gefunden: 5 Spieler, 2 Impostor, Kategorie Superhelden.').waitFor()
  await settle(ben.page)
  await shot(ben.page, '18-beitreten')
  await ben.page.getByRole('button', { name: 'Beitreten' }).tap()
  await ben.page.getByRole('heading', { name: 'Wer bist du?' }).waitFor()
  // Ohne QR-Code kennt das Handy nur Nummern; der Platz des Hosts ist gesperrt.
  assert.ok(await ben.page.getByRole('button', { name: /^Spieler 1/ }).isDisabled())
  await ben.page.getByRole('button', { name: 'Spieler 2', exact: true }).tap()
  await expectText(ben.page.locator('[data-testid=round-number]'), 'Runde 1')
  await expectText(ben.page.locator('[data-testid=cover-name]'), 'Spieler 2')

  step('Beitritt per gemeinsamem QR-Code: Namen stehen zur Auswahl')
  const juergen = await newPhone('Jürgen (QR für alle)', { url: sharedLink })
  await juergen.page.getByRole('heading', { name: 'Wer bist du?' }).waitFor()
  assert.equal(new URL(juergen.page.url()).hash, '', 'der Link verschwindet nach dem Beitritt aus der Adresse')
  assert.ok(await juergen.page.getByRole('button', { name: /^Anna/ }).isDisabled(), 'der Platz des Hosts ist gesperrt')
  await settle(juergen.page)
  await shot(juergen.page, '19-wer-bist-du')
  await juergen.page.getByRole('button', { name: 'Jürgen', exact: true }).tap()
  await expectText(juergen.page.locator('[data-testid=cover-name]'), 'Jürgen')

  step('Beitritt per persönlichem QR-Code: keine Auswahl, das Handy gehört fest einem Spieler')
  const zoe = await newPhone('Zoë (persönlich)', { url: personalLinks['Zoë'] })
  const emil = await newPhone('Emil (persönlich)', { url: personalLinks['Emil'] })
  await expectText(zoe.page.locator('[data-testid=cover-name]'), 'Zoë')
  await expectText(emil.page.locator('[data-testid=cover-name]'), 'Emil')
  assert.equal(await zoe.page.getByRole('heading', { name: 'Wer bist du?' }).count(), 0)
  await settle(zoe.page)
  await shot(zoe.page, '20-eigene-karte')

  // ── Runde 1 auf allen fünf Handys ──────────────────────────────────────────────────────────
  step('Runde 1: jedes Handy zeigt nur die eigene Karte, alle sehen dieselbe Runde')
  await host.page.getByRole('radio', { name: 'Ein Code für alle', exact: true }).tap()
  await host.page.getByRole('button', { name: 'Runde 1 starten' }).tap()
  await expectText(host.page.locator('[data-testid=cover-name]'), 'Anna')
  const phones = [
    { ...host, name: 'Anna', label: 'Anna' },
    { ...ben, name: 'Ben', label: 'Spieler 2' },
    { ...juergen, name: 'Jürgen', label: 'Jürgen' },
    { ...zoe, name: 'Zoë', label: 'Zoë' },
    { ...emil, name: 'Emil', label: 'Emil' },
  ]
  const round1 = await playMultiRound(phones, { round: 1, impostors: 2, hints: 2, names, screenshots: true })

  step('Host: Startspieler, eigene Karte noch einmal ansehen, Code erneut zeigen, Auflösung')
  await host.page.getByRole('button', { name: 'Weiter zur Runde' }).tap()
  await expectText(host.page.locator('[data-testid=round-number]'), 'Runde 1')
  const hostStarter = host.page.locator('[data-testid=starter][data-settled=true]')
  await hostStarter.waitFor({ timeout: 8000 })
  assert.equal((await hostStarter.textContent()).trim(), round1.starter, 'Host und Mitspieler sehen denselben Startspieler')

  await host.page.getByRole('button', { name: 'Meine Karte ansehen' }).tap()
  const peek = host.page.getByRole('dialog', { name: 'Deine Karte' })
  await peek.waitFor()
  assert.equal(await peek.locator('[data-testid=role-card]').getAttribute('data-role'), round1.roles.Anna.kind)
  await peek.getByRole('button', { name: 'Verdecken' }).tap()
  await host.page.getByRole('dialog').waitFor({ state: 'detached' })

  await host.page.getByRole('button', { name: 'Code und QR-Code zeigen' }).tap()
  const inviteSheet = host.page.getByRole('dialog', { name: 'Mitspieler einladen' })
  await inviteSheet.waitFor()
  await expectText(inviteSheet.locator('[data-testid=game-code]'), code)
  await inviteSheet.getByRole('button', { name: 'Fertig' }).tap()
  await host.page.getByRole('dialog').waitFor({ state: 'detached' })

  await host.page.getByRole('button', { name: 'Auflösen', exact: true }).tap()
  await host.page.getByRole('button', { name: 'Ja, auflösen' }).tap()
  await expectText(host.page.locator('[data-testid=result-word]'), round1.word)
  const shownImpostors = (await host.page.locator('[data-testid=result-impostors]').textContent()).trim()
  assert.equal(shownImpostors, joinList(round1.impostors), 'Auflösung nennt genau die Impostor')
  await expectText(host.page.locator('[data-testid=result-hints]'), joinList(round1.hints))

  // ── „Nur die eigene Karte“ ─────────────────────────────────────────────────────────────────
  step('Nur die eigene Karte: Neuladen und erneutes Scannen ändern den Spieler nicht')
  await zoe.page.reload()
  await expectText(zoe.page.locator('[data-testid=cover-name]'), 'Zoë')
  // Zoë scannt den QR-Code für alle: Ihr Handy bleibt trotzdem fest bei Zoë.
  await zoe.page.goto(sharedLink)
  await zoe.page.reload()
  await expectText(zoe.page.locator('[data-testid=cover-name]'), 'Zoë')
  assert.equal(await zoe.page.getByRole('heading', { name: 'Wer bist du?' }).count(), 0)
  // Auch Jürgen (gemeinsamer Code) wird nach der Wahl nicht noch einmal gefragt.
  await juergen.page.goto(sharedLink)
  await juergen.page.reload()
  await expectText(juergen.page.locator('[data-testid=cover-name]'), 'Jürgen')
  // Auf den Handys der Mitspieler gibt es keine Auflösung.
  for (const phone of phones.slice(1)) {
    assert.equal(await phone.page.getByRole('button', { name: 'Auflösen', exact: true }).count(), 0)
    assert.equal(await phone.page.locator('[data-testid=result-word]').count(), 0)
  }

  // ── Runde 2 ────────────────────────────────────────────────────────────────────────────────
  step('Runde 2: Host startet die nächste Runde, alle anderen ziehen nach')
  await host.page.getByText('tippen alle auf ihrem Handy auf „Nächste Runde“').waitFor()
  await host.page.getByRole('button', { name: 'Nächste Runde' }).tap()
  await expectText(host.page.locator('[data-testid=round-number]'), 'Runde 2')
  await host.page.getByText('Überall muss Runde 2 stehen').waitFor()
  for (const phone of phones.slice(1)) {
    // Nach dem Neuladen oben ist die Karte wieder „ungesehen“ – also erst ansehen und verdecken.
    if ((await phone.page.getByRole('button', { name: 'Nächste Runde' }).count()) === 0) {
      await viewOwnCard(phone.page)
    }
    await phone.page.getByRole('button', { name: 'Nächste Runde' }).tap()
    await phone.page.getByRole('dialog', { name: 'Runde 2 starten?' }).waitFor()
    await phone.page.getByRole('button', { name: 'Runde 2 starten' }).tap()
    await expectText(phone.page.locator('[data-testid=round-number]'), 'Runde 2')
  }
  const round2 = await playMultiRound(phones, { round: 2, impostors: 2, hints: 2, names })
  assert.notEqual(round2.word, round1.word, 'Runde 2 hat einen anderen Begriff')

  step('Falsche Runde erwischt: ein Mitspieler kann vor und wieder zurück')
  await ben.page.getByRole('button', { name: 'Nächste Runde' }).tap()
  await ben.page.getByRole('button', { name: 'Runde 3 starten' }).tap()
  await expectText(ben.page.locator('[data-testid=round-number]'), 'Runde 3')
  await viewOwnCard(ben.page)
  await ben.page.getByRole('button', { name: 'Nächste Runde' }).tap()
  await ben.page.getByRole('button', { name: 'Zurück zu Runde 2' }).tap()
  await expectText(ben.page.locator('[data-testid=round-number]'), 'Runde 2')
  const benAgain = await viewOwnCard(ben.page)
  assert.deepEqual(benAgain, round2.roles.Ben, 'zurück in Runde 2 zeigt wieder dieselbe Karte')

  // ── Randfälle ──────────────────────────────────────────────────────────────────────────────
  step('QR-Code einer anderen App-Version: klare Meldung statt falscher Karten')
  const outdated = await newPhone('Andere Version', { url: `${baseUrl}#j=${code}.2.deadbeef.Anna,Ben,Cem,Dana,Emil` })
  await outdated.page.getByRole('heading', { name: 'Spiel beitreten' }).waitFor()
  await outdated.page.getByRole('alert').getByText('passt nicht zu dieser Version').waitFor()
  await outdated.page.getByRole('button', { name: 'App aktualisieren' }).waitFor()
  assert.ok(new URL(outdated.page.url()).hash.startsWith('#j='), 'der Link bleibt für den Neustart nach dem Update erhalten')
  await outdated.context.close()

  step('Spiel verlassen und beenden: Rückfrage, danach wieder die Einstellungen')
  await emil.page.getByRole('button', { name: 'Spiel verlassen' }).tap()
  await emil.page.getByRole('dialog', { name: 'Spiel verlassen?' }).getByRole('button', { name: 'Spiel verlassen' }).tap()
  await emil.page.getByRole('heading', { level: 1, name: 'Impostor' }).waitFor()
  await emil.page.reload()
  await emil.page.getByRole('heading', { level: 1, name: 'Impostor' }).waitFor()

  await host.page.getByRole('button', { name: 'Spiel beenden' }).tap()
  await host.page.getByRole('dialog', { name: 'Spiel beenden?' }).getByRole('button', { name: 'Spiel beenden' }).tap()
  await host.page.getByRole('heading', { level: 1, name: 'Impostor' }).waitFor()
  assert.equal(await checkedOption(host.page, 'Spielmodus'), 'Mehrere Handys', 'der Modus bleibt gewählt')

  for (const phone of [host, ben, juergen, zoe, emil]) await phone.context.close()
}

/**
 * Alle Handys decken ihre eigene Karte auf. Geprüft wird, dass sie zusammenpassen:
 * gleiche Runde, gleicher Begriff, richtige Zahl an Impostorn, gleiche Hinweise.
 */
async function playMultiRound(phones, { round, impostors, hints, names, screenshots = false }) {
  const roles = {}
  for (const phone of phones) {
    await expectText(phone.page.locator('[data-testid=round-number]'), `Runde ${round}`)
    await expectText(phone.page.locator('[data-testid=cover-name]'), phone.label)
    await settle(phone.page)
    await assertCovered(phone.page)
    roles[phone.name] = await viewOwnCard(phone.page, {
      shotName: screenshots && phone.name === 'Jürgen' ? '21-mitspieler-nach-karte' : undefined,
    })
  }

  const impostorNames = names.filter((name) => roles[name].kind === 'impostor')
  const crewNames = names.filter((name) => roles[name].kind === 'crew')
  assert.equal(impostorNames.length, impostors, `genau ${impostors} Impostor über alle Handys`)

  const words = new Set(crewNames.map((name) => roles[name].word))
  assert.equal(words.size, 1, 'alle normalen Spieler sehen denselben Begriff')
  const [word] = words

  const hintSets = new Set(impostorNames.map((name) => roles[name].hints.join('|')))
  assert.equal(hintSets.size, 1, 'alle Impostor sehen dieselben Hinweise')
  const hintList = roles[impostorNames[0]].hints
  assert.equal(hintList.length, hints)

  // Impostor kennen ihre Kollegen. Per QR-Code mit Namen, per getipptem Code mit Platznummer.
  for (const name of impostorNames) {
    const others = impostorNames.filter((other) => other !== name)
    const typedCode = phones.find((phone) => phone.name === name).label.startsWith('Spieler')
    const expected = others.map((other) => (typedCode ? `Spieler ${names.indexOf(other) + 1}` : other))
    assert.deepEqual([...roles[name].team].sort(), [...expected].sort(), `${name} sieht die richtigen Kollegen`)
  }

  // Der Startspieler steht nach dem Ansehen auf jedem Mitspieler-Handy – überall derselbe.
  const starters = new Set()
  for (const phone of phones.slice(1)) {
    const info = (await phone.page.locator('[data-testid=guest-info]').textContent()).trim()
    const starterLabel = info.split(' beginnt.')[0]
    const index = starterLabel.startsWith('Spieler ') ? Number(starterLabel.slice(8)) - 1 : names.indexOf(starterLabel)
    assert.ok(index >= 0 && index < names.length, `Startspieler „${starterLabel}“ ist ein Mitspieler`)
    starters.add(names[index])
    assert.match(info, /Aufgelöst wird am Handy von/)
  }
  assert.equal(starters.size, 1, 'alle Handys nennen denselben Startspieler')

  return { roles, word, hints: hintList, impostors: impostorNames, starter: [...starters][0] }
}

/** Eigene Karte hochwischen, lesen und wieder verdecken (Mehr-Handy-Modus). */
async function viewOwnCard(page, { shotName } = {}) {
  const cover = page.locator('[data-testid=cover-card]')
  await cover.waitFor()
  await settle(page)
  await swipeUp(page, cover, 340)
  await page.getByRole('button', { name: 'Verdecken' }).waitFor()
  await settle(page)
  await assertNoOverflow(page, '[data-testid=role-card]')
  const role = await readRole(page)
  await page.getByRole('button', { name: 'Verdecken' }).tap()
  await page.getByRole('button', { name: /Weiter zur Runde|Nächste Runde/ }).waitFor()
  await settle(page)
  await assertCovered(page)
  if (shotName) await shot(page, shotName)
  return role
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// PWA
// ═════════════════════════════════════════════════════════════════════════════════════════════

async function testPwa({ context, page }) {
  step('PWA: Manifest, Service Worker und Offline-Start')
  const manifestHref = await page.locator('link[rel=manifest]').getAttribute('href')
  const manifest = await (await page.request.get(new URL(manifestHref, baseUrl).href)).json()
  assert.equal(manifest.display, 'standalone')
  assert.equal(manifest.lang, 'de')
  assert.ok(manifest.icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'maskable'))
  for (const icon of manifest.icons) {
    const response = await page.request.get(new URL(icon.src, new URL(manifestHref, baseUrl)).href)
    assert.equal(response.status(), 200, `Icon ${icon.src} ist erreichbar`)
  }
  assert.ok(new URL(manifest.start_url, baseUrl).href.startsWith(baseUrl), 'start_url liegt im Basispfad')

  const scope = await page.evaluate(() => navigator.serviceWorker.ready.then((r) => r.scope))
  assert.equal(scope, baseUrl, 'Service Worker deckt genau den Basispfad ab')
  await page.waitForFunction(async () => (await caches.keys()).length > 0)
  await page.waitForTimeout(1500)
  await context.setOffline(true)
  await page.reload()
  await expectText(page.getByRole('heading', { level: 1 }), 'Impostor')
  await page.getByRole('button', { name: "Los geht's" }).tap()
  await page.locator('[data-testid=cover-name]').waitFor()
  await settle(page)
  assert.ok(
    await page.evaluate(async () => {
      await document.fonts.ready
      return [...document.fonts].some((font) => font.family.includes('Bricolage') && font.status === 'loaded')
    }),
    'Schrift ist offline verfügbar',
  )

  // Auch ein Spiel für mehrere Handys lässt sich ohne Netz erstellen – es braucht keinen Server.
  await page.getByRole('button', { name: 'Runde abbrechen' }).tap()
  await page.getByRole('dialog').getByRole('button', { name: 'Runde abbrechen' }).tap()
  await page.getByRole('radio', { name: 'Mehrere Handys', exact: true }).tap()
  await page.getByRole('button', { name: 'Spiel erstellen' }).tap()
  await page.locator('[data-testid=game-code]').waitFor()
  assert.ok(await decodeQr(page.locator('[data-testid=qr-code]')), 'QR-Code entsteht auch offline')
  await context.setOffline(false)
  await context.close()
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// Hilfsfunktionen
// ═════════════════════════════════════════════════════════════════════════════════════════════

/** Ein simuliertes Handy: eigener Speicher, Touch-Bedienung, iPhone-Format. */
async function newPhone(label, { url = baseUrl, timeTravel = false } = {}) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'de-DE',
  })
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push(`[${label}] ${error}`))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`[${label}] ${message.text()}`)
  })
  if (timeTravel) {
    // Lässt die Uhrzeit der Seite springen (window.__jump), ohne Timer oder Animationen anzufassen.
    await page.addInitScript(() => {
      const realNow = Date.now.bind(Date)
      let offset = 0
      Date.now = () => realNow() + offset
      window.__jump = (ms) => {
        offset += ms
      }
    })
  }
  await page.goto(url)
  return { context, page }
}

/**
 * Ein-Handy-Modus: Das Handy geht reihum. Die Reihenfolge ist zufällig – geprüft wird, dass jeder
 * genau einmal drankommt, dazu Rollen, Begriff, Hinweise und Fortschritt.
 */
async function passPhoneAround(page, players, { impostors, hints: hintCount = 2, screenshots = false, impostorShot }) {
  const total = players.length
  const cover = page.locator('[data-testid=cover-card]')
  const role = page.locator('[data-testid=role-card]')
  const seen = { word: null, hints: null, impostors: [], crew: [], order: [], teams: {} }
  let shotImpostor = false
  let shotCrew = false

  for (let index = 0; index < total; index++) {
    await expectText(page.locator('[data-testid=progress]'), `${index + 1}/${total}`)
    await settle(page)
    const name = (await page.locator('[data-testid=cover-name]').textContent()).trim()
    assert.ok(players.includes(name), `„${name}“ ist ein Mitspieler`)
    assert.ok(!seen.order.includes(name), `„${name}“ kommt nur einmal dran`)
    seen.order.push(name)
    assert.equal(await page.getByRole('button', { name: 'Weiter' }).count(), 0)
    await assertCovered(page)
    await page.getByText(`Gib das Handy an ${name}.`).waitFor()
    if (screenshots && index === 0) await shot(page, '04-verdeckte-karte')

    await swipeUp(page, cover, 340)
    await page.getByRole('button', { name: 'Weiter' }).waitFor()
    await settle(page)
    await assertNoOverflow(page, '[data-testid=role-card]')

    const card = await readRole(page)
    if (card.kind === 'impostor') {
      seen.impostors.push(name)
      assert.equal(card.hints.length, hintCount, `Impostor sieht genau ${hintCount} Hinweis(e)`)
      assert.equal(new Set(card.hints).size, hintCount, 'kein Hinweis doppelt')
      assert.ok(seen.hints === null || sameList(seen.hints, card.hints), 'alle Impostor sehen dieselben Hinweise')
      seen.hints = card.hints
      seen.teams[name] = card.team
      if ((screenshots || impostorShot) && !shotImpostor) {
        shotImpostor = true
        await shot(page, impostorShot ?? '05-rolle-impostor')
      }
    } else {
      seen.crew.push(name)
      assert.ok(seen.word === null || seen.word === card.word, 'alle normalen Spieler sehen denselben Begriff')
      seen.word = card.word
      if (screenshots && !shotCrew) {
        shotCrew = true
        await shot(page, '06-rolle-begriff')
      }
    }

    await page.getByRole('button', { name: 'Weiter' }).tap()
    if (index + 1 < total) {
      // „Weiter“ verdeckt alles, dann ist der Nächste dran.
      await expectText(page.locator('[data-testid=progress]'), `${index + 2}/${total}`)
    } else {
      await page.getByRole('button', { name: 'Spiel starten' }).waitFor()
      assert.equal(await role.count(), 0, 'nach dem letzten Spieler ist keine Rolle mehr im Dokument')
    }
  }

  assert.deepEqual([...seen.order].sort(), [...players].sort(), 'jeder Spieler war genau einmal dran')
  assert.equal(seen.impostors.length, impostors, `genau ${impostors} Impostor`)
  assert.equal(seen.crew.length, total - impostors)
  assert.ok(seen.word, 'es gibt einen Begriff')
  assert.ok(!seen.hints.some((hint) => hint.toLowerCase() === seen.word.toLowerCase()))

  // Impostor kennen ihre Kollegen – und nur die.
  for (const name of seen.impostors) {
    const others = seen.impostors.filter((other) => other !== name)
    assert.deepEqual([...seen.teams[name]].sort(), [...others].sort(), `${name} sieht genau die anderen Impostor`)
  }

  return seen
}

/** Liest die aufgedeckte Karte: Rolle, Begriff bzw. Hinweise und Kollegen. */
async function readRole(page) {
  const role = page.locator('[data-testid=role-card]').last()
  const kind = await role.getAttribute('data-role')
  if (kind === 'impostor') {
    assert.equal(await role.locator('[data-testid=secret-word]').count(), 0, 'Impostor sieht den Begriff nicht')
    const teamText = (await role.locator('[data-testid=teammates]').textContent()).trim()
    const team =
      teamText === 'Du bist allein unterwegs.' ? [] : teamText.replace('Mit dir im Team: ', '').split(/, | und /)
    return { kind, hints: await role.locator('[data-testid=hint]').allTextContents(), team }
  }
  assert.equal(kind, 'crew')
  assert.equal(await role.locator('[data-testid=hint]').count(), 0, 'normale Spieler sehen keine Hinweise')
  const word = (await role.locator('[data-testid=secret-word]').textContent()).trim()
  assert.ok(word.length > 0)
  return { kind, word }
}

/** Vom Bildschirm „Alle wissen Bescheid“ bis zur Auflösung (Ein-Handy-Modus). */
async function finishRound(page) {
  await page.getByRole('button', { name: 'Spiel starten' }).tap()
  await page.locator('[data-testid=starter][data-settled=true]').waitFor({ timeout: 8000 })
  await page.getByRole('button', { name: 'Auflösen', exact: true }).tap()
  await page.getByRole('button', { name: 'Ja, auflösen' }).tap()
  await page.locator('[data-testid=result-word]').waitFor()
}

/** Die verdeckte Karte liegt vollständig über der Rollenkarte; an keiner Stelle scheint etwas durch. */
async function assertCovered(page) {
  const result = await page.evaluate(() => {
    const cover = document.querySelector('[data-testid=cover-card]')
    const role = document.querySelector('[data-testid=role-card]')
    if (!cover || !role) return { ok: false, reason: 'Karte fehlt' }
    const c = cover.getBoundingClientRect()
    const r = role.getBoundingClientRect()
    const contains = c.left <= r.left + 0.5 && c.top <= r.top + 0.5 && c.right >= r.right - 0.5 && c.bottom >= r.bottom - 0.5
    const points = [0.1, 0.3, 0.5, 0.7, 0.9].flatMap((fx) =>
      [0.1, 0.3, 0.5, 0.7, 0.9].map((fy) => [r.left + r.width * fx, r.top + r.height * fy]),
    )
    const allOnTop = points.every(([x, y]) => cover.contains(document.elementFromPoint(x, y)))
    const opaque = getComputedStyle(cover).backgroundColor === 'rgb(255, 255, 255)' && getComputedStyle(cover).opacity === '1'
    return { ok: contains && allOnTop && opaque, contains, allOnTop, opaque, hidden: role.getAttribute('aria-hidden') }
  })
  assert.ok(result.ok, `Rolle ist vollständig verdeckt (${JSON.stringify(result)})`)
  assert.equal(result.hidden, 'true', 'verdeckte Rolle ist auch für Screenreader verborgen')
}

/** Kein Text ragt aus der Karte heraus – wichtig bei langen Begriffen und drei Hinweisen. */
async function assertNoOverflow(page, selector) {
  const overflow = await page.evaluate((sel) => {
    const card = document.querySelector(sel)
    const bounds = card.getBoundingClientRect()
    return [...card.querySelectorAll('*')]
      .map((element) => ({ rect: element.getBoundingClientRect(), text: element.textContent.slice(0, 40) }))
      .filter(({ rect }) => rect.width > 0 && (rect.left < bounds.left - 1 || rect.right > bounds.right + 1 || rect.top < bounds.top - 1 || rect.bottom > bounds.bottom + 1))
      .map(({ text }) => text)
  }, selector)
  assert.deepEqual(overflow, [], 'kein Inhalt ragt über die Karte hinaus')
}

/** Echte Touch-Geste über das Chrome-DevTools-Protokoll. */
async function swipeUp(page, locator, distance) {
  const box = await locator.boundingBox()
  const x = box.x + box.width / 2
  const startY = box.y + box.height * 0.72
  const client = await page.context().newCDPSession(page)
  const steps = 10
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: startY }] })
  for (let i = 1; i <= steps; i++) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: startY - (distance * i) / steps }],
    })
    await page.waitForTimeout(16)
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await client.detach()
}

/** Fotografiert den QR-Code und liest ihn mit einem QR-Decoder – wie eine Handykamera. */
async function decodeQr(locator) {
  const image = PNG.sync.read(await locator.screenshot())
  const pixels = new Uint8ClampedArray(image.data.buffer, image.data.byteOffset, image.data.length)
  const result = jsQR(pixels, image.width, image.height)
  assert.ok(result, 'QR-Code ist lesbar')
  return result.data
}

async function count(page, label) {
  // Das aria-label („7 Spieler“) ist auch während der Zahlen-Animation eindeutig.
  const text = await page.getByRole('group', { name: label, exact: true }).locator('output').getAttribute('aria-label')
  return Number.parseInt(text, 10)
}

/** Name der gewählten Option einer Auswahlgruppe (Spielmodus, Hinweise …). */
async function checkedOption(page, groupName) {
  const checked = page.getByRole('radiogroup', { name: groupName }).locator('[role=radio][aria-checked=true]')
  assert.equal(await checked.count(), 1, `in „${groupName}“ ist genau eine Option gewählt`)
  return checked.getAttribute('aria-label')
}

async function expectText(locator, expected) {
  await locator.first().waitFor()
  const deadline = Date.now() + 6000
  let actual
  while (Date.now() < deadline) {
    actual = (await locator.first().textContent())?.trim()
    if (actual === expected) return
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  assert.equal(actual, expected)
}

/** Wartet, bis Übergänge und Federn ausgeschwungen sind. */
async function settle(page) {
  await page.waitForTimeout(700)
}

async function shot(page, name) {
  await page.screenshot({ path: join(shots, `${name}.png`) })
}

/** Stellt die Uhr des simulierten Handys vor (siehe newPhone mit timeTravel). */
async function jump(page, ms) {
  await page.evaluate((amount) => window.__jump(amount), ms)
}

function toSeconds(text) {
  const [minutes, seconds] = text.trim().split(':').map(Number)
  return minutes * 60 + seconds
}

function joinList(items) {
  if (items.length <= 1) return items[0] ?? ''
  return `${items.slice(0, -1).join(', ')} und ${items[items.length - 1]}`
}

function sameList(a, b) {
  return a.length === b.length && a.every((value, index) => value === b[index])
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function step(title) {
  console.log(`  ▸ ${title}`)
}

async function waitForServer(url) {
  const deadline = Date.now() + 20000
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url)
      if (response.ok) return
    } catch {
      // Server startet noch.
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error(`Vorschau-Server unter ${url} nicht erreichbar`)
}
