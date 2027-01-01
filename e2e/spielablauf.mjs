// End-to-End-Test: spielt komplette Runden in einem echten Chrome mit Touch-Emulation durch.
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
import { chromium } from 'playwright-core'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const shots = join(root, 'e2e', 'screenshots')
const PORT = 4173
const externalUrl = process.env.E2E_BASE_URL
const baseUrl = externalUrl ?? `http://localhost:${PORT}/Imposter/`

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

let failed = false
try {
  await run()
  console.log('\n✅ Alle Spielabläufe erfolgreich getestet.')
} catch (error) {
  failed = true
  console.error('\n❌ Test fehlgeschlagen:\n', error)
} finally {
  await browser.close()
  server?.kill()
}
process.exit(failed ? 1 : 0)

// ---------------------------------------------------------------------------------------------

async function run() {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'de-DE',
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(String(error)))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })

  await page.goto(baseUrl)
  await page.evaluate(() => localStorage.clear())
  await page.reload()

  // ── 1. Einstellungen ───────────────────────────────────────────────────────────────────────
  step('Einstellungen: Standardwerte, Grenzen und Eingaben')
  await expectText(page.getByRole('heading', { level: 1 }), 'Impostor')
  assert.equal(await page.locator('html').getAttribute('lang'), 'de')
  const categoryGroup = page.getByRole('radiogroup', { name: "Worum geht's?" })
  const hintGroup = page.getByRole('radiogroup', { name: 'Wie viele Hinweise?' })
  assert.equal(await categoryGroup.getByRole('radio').count(), 10, '9 Kategorien + Zufall')
  assert.equal(await hintGroup.getByRole('radio').count(), 3, 'Auswahl für 1, 2 oder 3 Hinweise')
  assert.equal(await checkedHintOption(page), '2 Hinweise', 'Standard sind zwei Hinweise')
  for (const name of [
    'Trends',
    'Spicy',
    'Filme & Serien',
    'Superhelden',
    'Marken',
    'Jugendwörter',
    'Boomerwörter',
    'Gen Z',
    'Dating Red Flags',
  ]) {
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

  const names = ['Anna', 'Ben', 'Cem', '', 'Anna'] // leer → „Spieler 4“, doppelt → „Anna 2“
  for (const [i, name] of names.entries()) {
    if (name) await page.getByLabel(`Name von Spieler ${i + 1}`, { exact: true }).fill(name)
  }
  const expectedNames = ['Anna', 'Ben', 'Cem', 'Spieler 4', 'Anna 2']

  await page.getByRole('radio', { name: /Marken/ }).tap()
  assert.equal(await page.getByRole('radio', { name: /Marken/ }).getAttribute('aria-checked'), 'true')
  await shot(page, '02-einstellungen-ausgefuellt')

  // Spielregeln öffnen und schließen.
  await page.getByRole('button', { name: 'Spielregeln anzeigen' }).tap()
  await page.getByRole('dialog', { name: 'So wird gespielt' }).waitFor()
  await settle(page)
  await shot(page, '03-spielregeln')
  await page.getByRole('button', { name: 'Verstanden' }).tap()
  await page.getByRole('dialog').waitFor({ state: 'detached' })

  // ── 2. Einstellungen überleben das Neuladen (LocalStorage) ─────────────────────────────────
  step('LocalStorage: Einstellungen und Namen bleiben nach dem Neuladen erhalten')
  await page.reload()
  assert.equal(await count(page, 'Spieler'), 5)
  assert.equal(await count(page, 'Impostor'), 2)
  assert.equal(await page.getByLabel('Name von Spieler 2', { exact: true }).inputValue(), 'Ben')
  assert.equal(await page.getByRole('radio', { name: /Marken/ }).getAttribute('aria-checked'), 'true')

  // ── 3. Karten aufdecken ────────────────────────────────────────────────────────────────────
  step('Rollenverteilung: jede Karte aufdecken, prüfen und wieder verdecken')
  await page.getByRole('button', { name: "Los geht's" }).tap()
  const first = await playRevealPhase(page, expectedNames, { impostors: 2, screenshots: true })

  // ── 4. Spiel starten, Startspieler, Auflösung ──────────────────────────────────────────────
  step('Spielstart: zufälliger Startspieler')
  await page.getByRole('heading', { name: 'Alle wissen Bescheid' }).waitFor()
  await settle(page)
  await shot(page, '07-alle-bereit')
  await page.getByRole('button', { name: 'Spiel starten' }).tap()
  const starter = page.locator('[data-testid=starter][data-settled=true]')
  await starter.waitFor({ timeout: 8000 })
  assert.ok(expectedNames.includes((await starter.textContent()).trim()), 'Startspieler ist ein Mitspieler')
  await expectText(page.getByText(/Spieler, davon/), '5 Spieler, davon 2 Impostor')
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

  // ── 5. Neue Runde mit gleichen Einstellungen, keine Begriffswiederholung ───────────────────
  step('Neue Runde: gleiche Einstellungen, neuer Begriff')
  const words = [first.word]
  for (let roundNo = 2; roundNo <= 4; roundNo++) {
    await page.getByRole('button', { name: 'Neue Runde' }).tap()
    const result = await playRevealPhase(page, expectedNames, { impostors: 2 })
    assert.ok(!words.includes(result.word), `Begriff „${result.word}“ darf sich nicht wiederholen`)
    words.push(result.word)
    await page.getByRole('button', { name: 'Spiel starten' }).tap()
    await page.locator('[data-testid=starter][data-settled=true]').waitFor({ timeout: 8000 })
    await page.getByRole('button', { name: 'Auflösen', exact: true }).tap()
    await page.getByRole('button', { name: 'Ja, auflösen' }).tap()
    await expectText(page.locator('[data-testid=result-word]'), result.word)
  }
  console.log(`     Begriffe der vier Runden: ${words.join(' · ')}`)

  // ── 6. Neue Einstellungen ──────────────────────────────────────────────────────────────────
  step('Einstellungen ändern: zurück zur Startseite, Namen bleiben erhalten')
  await page.getByRole('button', { name: 'Einstellungen ändern' }).tap()
  await page.getByRole('heading', { level: 1, name: 'Impostor' }).waitFor()
  assert.equal(await page.getByLabel('Name von Spieler 1', { exact: true }).inputValue(), 'Anna')
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Spieler: einer weniger' }).tap()
  assert.equal(await count(page, 'Spieler'), 3)
  assert.equal(await count(page, 'Impostor'), 1)
  await page.getByRole('radio', { name: /Dating Red Flags/ }).tap()

  // Hinweise durchklicken: 2 → 3 → 1 → 3. Es ist immer genau eine Option gewählt.
  for (const option of ['3 Hinweise', '1 Hinweis', '3 Hinweise']) {
    await page.getByRole('radio', { name: option, exact: true }).tap()
    assert.equal(await checkedHintOption(page), option)
  }
  await settle(page)
  await shot(page, '12-hinweise-einstellung')

  // ── 7. Wischgeste: zu kurz = bleibt verdeckt, Tastatur funktioniert ebenfalls ───────────────
  step('Wischgeste: kurzes Wischen deckt nichts auf, Tastatur als Alternative')
  await page.getByRole('button', { name: "Los geht's" }).tap()
  const cover = page.locator('[data-testid=cover-card]')
  await expectText(page.locator('[data-testid=cover-name]'), 'Anna')
  await settle(page)
  await swipeUp(page, cover, 50)
  await page.waitForTimeout(600)
  assert.equal(await page.getByRole('button', { name: 'Weiter' }).count(), 0, 'kurzes Wischen deckt nicht auf')
  await assertCovered(page)

  await cover.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Weiter' }).waitFor()
  await settle(page)
  const longWord = await page.locator('[data-testid=role-card]').innerText()
  assert.ok(longWord.length > 0)
  await assertNoOverflow(page, '[data-testid=role-card]')
  await shot(page, '11-langer-begriff')

  // ── 8. Abbrechen ───────────────────────────────────────────────────────────────────────────
  step('Abbrechen: Rückfrage, danach zurück zu den Einstellungen')
  await page.getByRole('button', { name: 'Runde abbrechen' }).tap()
  await page.getByRole('dialog', { name: 'Runde abbrechen?' }).waitFor()
  await page.getByRole('button', { name: 'Weiterspielen' }).tap()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await page.getByRole('button', { name: 'Weiter' }).waitFor()
  await page.getByRole('button', { name: 'Runde abbrechen' }).tap()
  await page.getByRole('dialog', { name: 'Runde abbrechen?' }).getByRole('button', { name: 'Runde abbrechen' }).tap()
  await page.getByRole('heading', { level: 1, name: 'Impostor' }).waitFor()

  // ── 9. Ein Impostor allein, drei Spieler ───────────────────────────────────────────────────
  step('Kleinste Runde mit drei Hinweisen: 3 Spieler, 1 Impostor ohne Teamkollegen')
  await page.getByRole('button', { name: "Los geht's" }).tap()
  const three = await playRevealPhase(page, ['Anna', 'Ben', 'Cem'], {
    impostors: 1,
    hints: 3,
    impostorShot: '13-impostor-drei-hinweise',
  })
  await finishRound(page)
  await expectText(page.locator('[data-testid=result-hints]'), joinList(three.hints))
  await page.getByText('Die Hinweise waren').waitFor()

  step('Ein Hinweis: Einstellung bleibt nach dem Neuladen erhalten und gilt für die nächste Runde')
  await page.getByRole('button', { name: 'Einstellungen ändern' }).tap()
  await page.getByRole('radio', { name: '1 Hinweis', exact: true }).tap()
  await page.reload()
  assert.equal(await checkedHintOption(page), '1 Hinweis')
  await page.getByRole('button', { name: "Los geht's" }).tap()
  const one = await playRevealPhase(page, ['Anna', 'Ben', 'Cem'], {
    impostors: 1,
    hints: 1,
    impostorShot: '14-impostor-ein-hinweis',
  })
  assert.ok(!three.hints.includes(undefined) && one.hints.length === 1)
  await finishRound(page)
  await expectText(page.locator('[data-testid=result-hints]'), one.hints[0])
  await page.getByText('Der Hinweis war').waitFor()
  await page.getByRole('button', { name: 'Einstellungen ändern' }).tap()
  await page.getByRole('heading', { level: 1, name: 'Impostor' }).waitFor()

  // ── 10. PWA: Manifest, Service Worker, Offline ─────────────────────────────────────────────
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
  // Kurz warten, bis der Precache gefüllt ist, dann ohne Netz neu laden.
  await page.waitForFunction(async () => (await caches.keys()).length > 0)
  await page.waitForTimeout(1500)
  await context.setOffline(true)
  await page.reload()
  await expectText(page.getByRole('heading', { level: 1 }), 'Impostor')
  await page.getByRole('button', { name: "Los geht's" }).tap()
  await expectText(page.locator('[data-testid=cover-name]'), 'Anna')
  await settle(page)
  // Die eingebettete Schrift muss auch offline geladen sein.
  assert.ok(
    await page.evaluate(async () => {
      await document.fonts.ready
      return [...document.fonts].some((font) => font.family.includes('Bricolage') && font.status === 'loaded')
    }),
    'Schrift ist offline verfügbar',
  )
  await context.setOffline(false)

  assert.deepEqual(errors, [], 'keine Fehler in der Browser-Konsole')
  await context.close()
}

/**
 * Deckt reihum alle Karten auf und prüft dabei Rollen, Begriff, Hinweise und Fortschritt.
 * Endet auf dem Bildschirm „Alle wissen Bescheid“.
 */
async function playRevealPhase(page, expectedNames, { impostors, hints: hintCount = 2, screenshots = false, impostorShot }) {
  const total = expectedNames.length
  const cover = page.locator('[data-testid=cover-card]')
  const role = page.locator('[data-testid=role-card]')
  const seen = { word: null, hints: null, impostors: [], crew: [] }
  let shotImpostor = false
  let shotCrew = false

  for (const [index, name] of expectedNames.entries()) {
    await expectText(page.locator('[data-testid=cover-name]'), name)
    await expectText(page.locator('[data-testid=progress]'), `${index + 1}/${total}`)
    await settle(page)
    assert.equal(await page.getByRole('button', { name: 'Weiter' }).count(), 0)
    await assertCovered(page)
    if (screenshots && index === 0) await shot(page, '04-verdeckte-karte')

    await swipeUp(page, cover, 340)
    await page.getByRole('button', { name: 'Weiter' }).waitFor()
    await settle(page)

    const kind = await role.getAttribute('data-role')
    await assertNoOverflow(page, '[data-testid=role-card]')
    if (kind === 'impostor') {
      seen.impostors.push(name)
      const hints = await role.locator('[data-testid=hint]').allTextContents()
      assert.equal(hints.length, hintCount, `Impostor sieht genau ${hintCount} Hinweis(e)`)
      assert.equal(new Set(hints).size, hintCount, 'kein Hinweis doppelt')
      assert.ok(seen.hints === null || sameList(seen.hints, hints), 'alle Impostor sehen dieselben Hinweise')
      seen.hints = hints
      assert.equal(await role.locator('[data-testid=secret-word]').count(), 0, 'Impostor sieht den Begriff nicht')
      seen[`team:${name}`] = (await role.locator('[data-testid=teammates]').textContent()).trim()
      if ((screenshots || impostorShot) && !shotImpostor) {
        shotImpostor = true
        await shot(page, impostorShot ?? '05-rolle-impostor')
      }
    } else {
      assert.equal(kind, 'crew')
      seen.crew.push(name)
      const word = (await role.locator('[data-testid=secret-word]').textContent()).trim()
      assert.ok(word.length > 0)
      assert.ok(seen.word === null || seen.word === word, 'alle normalen Spieler sehen denselben Begriff')
      seen.word = word
      assert.equal(await role.locator('[data-testid=hint]').count(), 0, 'normale Spieler sehen keine Hinweise')
      if (screenshots && !shotCrew) {
        shotCrew = true
        await shot(page, '06-rolle-begriff')
      }
    }

    await page.getByRole('button', { name: 'Weiter' }).tap()
    if (index + 1 < total) {
      // „Weiter“ verdeckt alles und zeigt den nächsten Namen.
      await expectText(page.locator('[data-testid=cover-name]'), expectedNames[index + 1])
    } else {
      await page.getByRole('button', { name: 'Spiel starten' }).waitFor()
      assert.equal(await role.count(), 0, 'nach dem letzten Spieler ist keine Rolle mehr im Dokument')
    }
  }

  assert.equal(seen.impostors.length, impostors, `genau ${impostors} Impostor`)
  assert.equal(seen.crew.length, total - impostors)
  assert.ok(seen.word, 'es gibt einen Begriff')
  assert.ok(!seen.hints.some((hint) => hint.toLowerCase() === seen.word.toLowerCase()))

  // Impostor kennen ihre Kollegen – und nur die.
  for (const name of seen.impostors) {
    const text = seen[`team:${name}`]
    const others = seen.impostors.filter((other) => other !== name)
    if (others.length === 0) {
      assert.equal(text, 'Du bist allein unterwegs.')
    } else {
      // „Mit dir im Team: Ben, Cem und Dana“ → exakt die anderen Impostor, niemand sonst.
      const listed = text.replace('Mit dir im Team: ', '').split(/, | und /)
      assert.deepEqual([...listed].sort(), [...others].sort(), `${name} sieht genau die anderen Impostor`)
    }
  }

  return seen
}

/** Vom Bildschirm „Alle wissen Bescheid“ bis zur Auflösung. */
async function finishRound(page) {
  await page.getByRole('button', { name: 'Spiel starten' }).tap()
  await page.locator('[data-testid=starter][data-settled=true]').waitFor({ timeout: 8000 })
  await page.getByRole('button', { name: 'Auflösen', exact: true }).tap()
  await page.getByRole('button', { name: 'Ja, auflösen' }).tap()
  await page.locator('[data-testid=result-word]').waitFor()
}

async function checkedHintOption(page) {
  const group = page.getByRole('radiogroup', { name: 'Wie viele Hinweise?' })
  const checked = group.locator('[role=radio][aria-checked=true]')
  assert.equal(await checked.count(), 1, 'genau eine Hinweis-Option ist gewählt')
  return checked.getAttribute('aria-label')
}

function joinList(items) {
  if (items.length <= 1) return items[0] ?? ''
  return `${items.slice(0, -1).join(', ')} und ${items[items.length - 1]}`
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

/** Kein Text ragt aus der Karte heraus – wichtig bei sehr langen Begriffen. */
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

async function count(page, label) {
  // Das aria-label („7 Spieler“) ist auch während der Zahlen-Animation eindeutig.
  const text = await page.getByRole('group', { name: label, exact: true }).locator('output').getAttribute('aria-label')
  return Number.parseInt(text, 10)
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
