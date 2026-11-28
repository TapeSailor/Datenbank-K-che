# Küche – Vorrat & Einkauf

Eine kleine iPhone-App (Web-App/PWA) als Datenbank für die eigene Küche:

- **Vorrat**: Alle Produkte mit **Foto**, **Füllstand** (voll / halb voll / fast leer / leer), **Ort + Fach**
  (z. B. „Kühlschrank → Tür“), Kategorie, Haltbarkeitsdatum und Notiz.
- **Suche** ohne Umlaut-Stress („gewurz“ findet „Gewürze“). Sie sucht auch in Ort und Fach, und die Wörter
  dürfen in beliebiger Reihenfolge stehen („tür kühlschrank“).
- **Einkaufsliste**: Was *fast leer* oder *leer* ist, landet automatisch darauf. Volle Produkte kannst du
  von Hand hinzufügen, freie Einträge (z. B. „Brot“) auch. Beim Einkaufen abhaken, dann
  „Einkauf abschließen“: Die Produkte stehen wieder auf *voll* (mit Rückgängig).
- **Haltbarkeit**: Hinweis auf Produkte, die bald ablaufen oder abgelaufen sind.
- **Orte**: Pro Ort siehst du, was in welchem Fach steht. Orte, Fächer und Kategorien sind frei anpassbar.
- Funktioniert **offline**, hat einen **Dark Mode** und sendet **keine Daten ins Internet**. Alles bleibt auf dem iPhone.

## Auf dem iPhone installieren

1. Die App-Adresse (siehe *Hosting*) in **Safari** öffnen.
2. Unten auf **Teilen** (Quadrat mit Pfeil) tippen und dann **„Zum Home-Bildschirm“** wählen.
3. Die App ab jetzt nur noch über das neue Icon „Küche“ starten.

> **Wichtig:** Safari und die installierte App haben auf dem iPhone **getrennte Speicher**.
> Trage deine Produkte deshalb erst in der installierten App ein.
> Wenn du die App vom Home-Bildschirm löschst, sind auch ihre Daten weg.

## Hosting

Die App besteht nur aus statischen Dateien, es gibt keinen Build-Schritt. Sie braucht nur eine
**HTTPS**-Adresse. Zwei kostenlose Wege:

### A) GitHub Pages (am einfachsten)

GitHub Pages ist für **private** Repositories nur mit einem bezahlten GitHub-Plan verfügbar.
Ohne bezahlten Plan musst du das Repository dafür öffentlich machen. Öffentlich ist dann nur der
**Programmcode**, deine Küchendaten liegen nie auf GitHub.

1. *Settings → General → Danger Zone → Change visibility → Public* (entfällt mit GitHub Pro)
2. *Settings → Pages → Build and deployment → Source: „Deploy from a branch“*
3. Branch wählen (z. B. `main`), Ordner `/ (root)`, **Save**.
4. Nach etwa einer Minute ist die App unter `https://<benutzername>.github.io/Datenbank-K-che/` erreichbar.

### B) Netlify oder Cloudflare Pages (Repository bleibt privat)

Bei [Netlify](https://app.netlify.com) oder [Cloudflare Pages](https://pages.cloudflare.com) ein Konto
anlegen, *„Import from GitHub“* wählen und dieses Repository auswählen.
**Build command:** leer lassen, **Publish directory:** `/` (Wurzel).

## Updates einspielen

Der Service Worker speichert die App für den Offline-Betrieb. Nach jeder Änderung an den App-Dateien
muss in `sw.js` die Konstante `VERSION` erhöht werden (z. B. `kueche-1.0.1`). Neue Dateien gehören
außerdem in die Liste `ASSETS`. Beim nächsten Öffnen erscheint dann in der App
„Neue Version verfügbar → Aktualisieren“.

## Entwicklung

```bash
node tests/serve.cjs 8080          # http://localhost:8080/
node tests/e2e.cjs                 # End-to-End-Test (braucht Playwright + Chromium)
node tests/e2e.cjs ./screenshots   # dasselbe, plus Screenshots
```

Für die Tests: `npm i -D playwright && npx playwright install chromium`.

### Aufbau

| Pfad | Inhalt |
| --- | --- |
| `index.html`, `manifest.webmanifest`, `icons/` | Einstieg, App-Manifest, App-Icon |
| `sw.js` | Service Worker (offline, Updates) |
| `css/app.css` | Design (iOS-Stil, Hell/Dunkel) |
| `js/db.js` | IndexedDB (lokale Datenbank) |
| `js/store.js` | Datenmodell & alle Aktionen (Produkte, Orte, Kategorien, Einkaufsliste) |
| `js/images.js` | Fotos verkleinern (1280 px + 240 px Vorschaubild) |
| `js/components/` | Oberfläche: Vorrat, Einkauf, Orte, Mehr, Produkt-Formular & -Details |
| `vendor/preact-htm.js` | [Preact](https://preactjs.com) + [htm](https://github.com/developit/htm), lokal eingebunden (MIT / Apache-2.0) |
| `tests/` | lokaler Server und End-to-End-Test |
