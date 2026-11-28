// End-to-End-Test: bedient die App wie auf einem iPhone (Viewport 390×844) in Chromium.
// Voraussetzung: Playwright (npm i -D playwright && npx playwright install chromium)
// Aufruf: node tests/e2e.cjs [ordner-für-screenshots]

const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert/strict');
const { createServer } = require('./serve.cjs');

const BASE = '/Datenbank-K-che/';
const shotDir = process.argv[2] || null;

function isoInDays(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function makePhoto(browser, dir, name, emoji, from, to) {
  const page = await browser.newPage({ viewport: { width: 900, height: 1200 } });
  await page.setContent(
    `<body style="margin:0"><div style="width:900px;height:1200px;background:linear-gradient(160deg,${from},${to});display:grid;place-items:center;font-size:420px">${emoji}</div></body>`,
  );
  const file = path.join(dir, `${name}.jpg`);
  await page.screenshot({ path: file, type: 'jpeg', quality: 85 });
  await page.close();
  return file;
}

// Jede App-Datei muss im Service Worker stehen, sonst fehlt sie offline.
function checkServiceWorkerAssets() {
  const root = path.resolve(__dirname, '..');
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const walk = (dir) =>
    fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
    );
  const files = [...walk('js'), ...walk('css'), ...walk('vendor'), ...walk('icons').filter((f) => f.endsWith('.png'))];
  const missing = files.filter((f) => !sw.includes(`'./${f.split(path.sep).join('/')}'`));
  assert.deepEqual(missing, [], 'Dateien fehlen in sw.js');
}

(async () => {
  checkServiceWorkerAssets();
  console.log('✓ Alle App-Dateien stehen im Service Worker');
  const server = createServer(BASE);
  await new Promise((r) => server.listen(0, r));
  const url = `http://localhost:${server.address().port}${BASE}`;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kueche-'));
  const browser = await chromium.launch();

  const photos = {
    paprika: await makePhoto(browser, tmp, 'paprika', '🌶️', '#ef4444', '#7f1d1d'),
    zimt: await makePhoto(browser, tmp, 'zimt', '🟤', '#d6a26b', '#7c4a1e'),
    basilikum: await makePhoto(browser, tmp, 'basilikum', '🌿', '#86efac', '#166534'),
    oel: await makePhoto(browser, tmp, 'oel', '🫒', '#fde68a', '#65a30d'),
  };

  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: shotDir ? 2 : 1,
    isMobile: true,
    hasTouch: true,
    locale: 'de-DE',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()));

  const shot = async (name) => {
    if (!shotDir) return;
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(shotDir, `${name}.png`) });
  };
  const step = (msg) => console.log('✓', msg);
  const tab = (label) => page.locator('.tabbar .tab', { hasText: label }).click();
  const topSheet = () => page.locator('.sheet-wrap:not(.closing) .sheet').last();

  async function addItem({ name, photo, loc, comp, cat, level, expiry, next = false }) {
    const sheet = topSheet();
    await sheet.locator('.sheet-title', { hasText: 'Neues Produkt' }).waitFor();
    if (photo) {
      await sheet.locator('[data-testid=photo-input]').setInputFiles(photo);
      await sheet.locator('.photo-box img').waitFor();
    }
    await sheet.locator('input[name=name]').fill(name);
    if (loc) await sheet.locator('select[name=location]').selectOption({ label: loc });
    if (comp) await sheet.locator('select[name=compartment]').selectOption({ label: comp });
    if (cat) await sheet.locator('select[name=category]').selectOption({ label: cat });
    if (level) await sheet.getByRole('radio', { name: level, exact: true }).click();
    if (expiry) await sheet.locator('input[name=expiry]').fill(expiry);
    if (next) {
      await sheet.getByRole('button', { name: 'Speichern & nächstes Produkt' }).click();
      await page.locator('.toast', { hasText: `„${name}“ gespeichert` }).waitFor();
    } else {
      await sheet.locator('.form-actions').getByRole('button', { name: 'Speichern', exact: true }).click();
      await page.waitForSelector('.sheet-wrap', { state: 'detached' });
    }
  }

  try {
    await page.goto(url);
    await page.getByText('Deine Küche ist noch leer').waitFor();
    await page.locator('.install-hint', { hasText: 'Zum Home-Bildschirm' }).waitFor();
    step('Leerer Start mit Installations-Hinweis');
    await shot('00-installieren');
    await page.getByRole('button', { name: 'Ausblenden' }).click();
    assert.equal(await page.locator('.install-hint').count(), 0);
    await shot('01-leer');

    await page.getByRole('button', { name: 'Erstes Produkt anlegen' }).click();
    await addItem({
      name: 'Paprika edelsüß',
      photo: photos.paprika,
      loc: '🫙 Gewürzregal',
      comp: 'Reihe 1',
      cat: '🌶️ Gewürze',
      level: 'Halb voll',
      expiry: '2027-03-01',
      next: true,
    });
    // Ort & Kategorie bleiben für das nächste Produkt erhalten
    const form = topSheet();
    assert.equal(await form.locator('input[name=name]').inputValue(), '');
    assert.equal(await form.locator('select[name=location] option:checked').textContent(), '🫙 Gewürzregal');
    assert.equal(await form.locator('select[name=category] option:checked').textContent(), '🌶️ Gewürze');
    step('„Speichern & nächstes“ behält Ort und Kategorie');

    await form.locator('input[name=name]').fill('Paprika');
    await form.locator('.hint', { hasText: 'Paprika edelsüß' }).waitFor();
    step('Hinweis auf bereits vorhandenes Produkt');
    await shot('02-formular');

    await addItem({ name: 'Zimt', photo: photos.zimt, comp: 'Reihe 2', level: 'Fast leer' });

    await page.locator('.fab').click();
    await addItem({ name: 'Basilikum', photo: photos.basilikum, loc: '🧊 Kühlschrank', comp: 'Gemüsefach', cat: '🌿 Kräuter', level: 'Voll' });
    await page.locator('.fab').click();
    await addItem({ name: 'Olivenöl', photo: photos.oel, loc: '🗄️ Vorratsschrank', comp: 'Unten', cat: '🫒 Öle & Essig', level: 'Voll' });
    await page.locator('.fab').click();
    await addItem({ name: 'Milch', loc: '🧊 Kühlschrank', comp: 'Tür', cat: '🧀 Milchprodukte', level: 'Leer', expiry: isoInDays(2) });
    await page.locator('.fab').click();
    await addItem({ name: 'Senf', loc: '🧊 Kühlschrank', comp: 'Tür', cat: '🥫 Konserven & Saucen', level: 'Halb voll', expiry: isoInDays(-3) });

    await page.getByText('6 Produkte').waitFor();
    await page.locator('.banner', { hasText: 'Haltbarkeit: 1 abgelaufen · 1 läuft bald ab' }).waitFor();
    assert.equal(await page.locator('.tab-badge').textContent(), '2');
    step('6 Produkte angelegt, Ablauf-Hinweis und Einkaufs-Badge (2) sichtbar');
    await shot('03-vorrat');

    // Detailansicht & Füllstand
    await page.locator('.item-row', { hasText: 'Paprika edelsüß' }).click();
    const detail = topSheet();
    await detail.locator('.where-place', { hasText: 'Gewürzregal → Reihe 1' }).waitFor();
    await detail.locator('.detail-photo img').waitFor();
    await shot('04-detail');
    await detail.getByRole('radio', { name: 'Fast leer', exact: true }).click();
    await detail.getByText('Steht automatisch auf der Einkaufsliste.').waitFor();
    assert.equal(await page.locator('.tab-badge').textContent(), '3');
    step('Füllstand in der Detailansicht geändert, landet auf der Einkaufsliste');
    await detail.getByRole('button', { name: 'Fertig' }).click();
    await page.waitForSelector('.sheet-wrap', { state: 'detached' });

    // Manuell auf die Liste
    await page.locator('.item-row', { hasText: 'Olivenöl' }).click();
    await topSheet().getByRole('button', { name: 'Hinzufügen' }).click();
    await topSheet().getByText('Steht auf der Einkaufsliste.').waitFor();
    await topSheet().getByRole('button', { name: 'Fertig' }).click();
    await page.waitForSelector('.sheet-wrap', { state: 'detached' });
    assert.equal(await page.locator('.tab-badge').textContent(), '4');
    step('Volles Produkt manuell auf die Einkaufsliste gesetzt');

    // Einkaufsliste
    await tab('Einkauf');
    await page.getByRole('heading', { name: 'Einkaufsliste' }).waitFor();
    assert.equal(await page.locator('.shop-row').count(), 4);
    await page.getByPlaceholder('Weiteres hinzufügen').fill('Brot');
    await page.getByRole('button', { name: 'Hinzufügen', exact: true }).click();
    await page.locator('.shop-row', { hasText: 'Brot' }).waitFor();
    await page.getByRole('button', { name: 'Zimt abhaken' }).click();
    await page.getByRole('button', { name: 'Brot abhaken' }).click();
    await page.getByRole('button', { name: 'Einkauf abschließen (2)' }).waitFor();
    step('Einkaufsliste: 4 Produkte + freier Eintrag, 2 abgehakt');
    await shot('05-einkauf');

    await page.getByRole('button', { name: 'Einkauf abschließen (2)' }).click();
    await page.locator('.toast', { hasText: '2 Einträge erledigt' }).waitFor();
    assert.equal(await page.locator('.shop-row', { hasText: 'Zimt' }).count(), 0);
    await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click();
    await page.locator('.shop-row', { hasText: 'Zimt' }).waitFor();
    await page.locator('.shop-row', { hasText: 'Brot' }).waitFor();
    step('Einkauf abschließen + Rückgängig funktionieren');
    await page.getByRole('button', { name: 'Einkauf abschließen (2)' }).click();
    await page.locator('.toast', { hasText: 'erledigt' }).waitFor();

    await tab('Vorrat');
    await page.locator('.item-row', { hasText: 'Zimt' }).locator('.level-badge', { hasText: 'Voll' }).waitFor();
    step('Gekaufter Zimt steht wieder auf „Voll“');

    // Suche
    const search = page.getByLabel('Produkte durchsuchen');
    await search.fill('gewurz');
    assert.equal(await page.locator('.item-row').count(), 2);
    await search.fill('tür kühlschrank');
    assert.equal(await page.locator('.item-row').count(), 2);
    await search.fill('senf tur');
    assert.equal(await page.locator('.item-row').count(), 1);
    step('Suche findet über Kategorie und Ort, ohne Umlaute');
    await search.fill('Kurkuma');
    await page.getByText('Nichts gefunden für „Kurkuma“').waitFor();
    await shot('06-suche-leer');
    await page.getByRole('button', { name: '🛒 Auf die Einkaufsliste' }).click();
    await page.locator('.toast', { hasText: 'Kurkuma' }).waitFor();
    assert.equal(await search.inputValue(), '');
    step('Nicht gefundenes Produkt direkt auf die Einkaufsliste');

    // Filter & Gruppierung
    await page.locator('.chip', { hasText: 'Läuft ab' }).click();
    assert.equal(await page.locator('.item-row').count(), 2);
    await page.locator('.chip', { hasText: 'Alle' }).click();
    await page.getByRole('tab', { name: 'Nach Ort' }).click();
    await page.locator('.section-title', { hasText: 'Kühlschrank' }).waitFor();
    step('Filter „Läuft ab“ und Gruppierung nach Ort');
    await shot('07-nach-ort');

    // Orte
    await tab('Orte');
    await page.locator('.nav-row', { hasText: 'Kühlschrank' }).click();
    let sheet = topSheet();
    await sheet.locator('.list-section', { hasText: 'Tür' }).locator('.item-row', { hasText: 'Milch' }).waitFor();
    await sheet.locator('.list-section', { hasText: 'Gemüsefach' }).locator('.item-row', { hasText: 'Basilikum' }).waitFor();
    await shot('08-ort');
    await sheet.getByRole('button', { name: 'Bearbeiten' }).click();
    sheet = topSheet();
    await sheet.getByRole('button', { name: 'Fach hinzufügen' }).click();
    await sheet.locator('.comp-row input').last().fill('Butterfach');
    await sheet.getByRole('button', { name: 'Sichern' }).click();
    await page.locator('.sheet-wrap:not(.closing) .section-title', { hasText: 'Butterfach' }).waitFor();
    step('Ort zeigt Produkte nach Fach, neues Fach angelegt');
    await topSheet().getByRole('button', { name: 'Fertig' }).click();
    await page.waitForSelector('.sheet-wrap', { state: 'detached' });

    // Bearbeiten & Löschen
    await tab('Vorrat');
    await page.locator('.item-row', { hasText: 'Basilikum' }).click();
    await topSheet().getByRole('button', { name: 'Bearbeiten' }).click();
    await topSheet().locator('input[name=name]').fill('Basilikum frisch');
    await topSheet().getByRole('button', { name: 'Sichern' }).click();
    await page.locator('.sheet-title', { hasText: 'Basilikum frisch' }).waitFor();
    await topSheet().getByRole('button', { name: 'Bearbeiten' }).click();
    await topSheet().getByRole('button', { name: 'Produkt löschen' }).click();
    await page.locator('.dialog').getByRole('button', { name: 'Löschen' }).click();
    await page.waitForSelector('.sheet-wrap', { state: 'detached' });
    await page.getByText('5 Produkte').waitFor();
    step('Produkt umbenannt und gelöscht');

    // Mehr
    await tab('Mehr');
    await page.getByRole('button', { name: 'Kategorie hinzufügen' }).click();
    await topSheet().getByPlaceholder('z. B. Tee').fill('Tee');
    await topSheet().getByRole('button', { name: '☕' }).click();
    await topSheet().getByRole('button', { name: 'Sichern' }).click();
    await page.locator('.nav-row', { hasText: 'Tee' }).waitFor();
    step('Kategorie angelegt');
    await shot('09-mehr');

    // Daten bleiben nach Neuladen erhalten
    await tab('Vorrat');
    await page.reload();
    await page.getByText('5 Produkte').waitFor();
    await page.locator('.item-row', { hasText: 'Paprika edelsüß' }).locator('img').waitFor();
    step('Daten und Fotos bleiben nach Neuladen erhalten');

    // Offline-Start über den Service Worker
    await page.evaluate(() => navigator.serviceWorker.ready);
    await context.setOffline(true);
    await page.reload();
    await page.getByText('5 Produkte').waitFor();
    await context.setOffline(false);
    step('App startet offline');

    if (shotDir) {
      await page.emulateMedia({ colorScheme: 'dark' });
      await shot('10-dunkel');
      await page.locator('.item-row', { hasText: 'Paprika edelsüß' }).click();
      await topSheet().locator('.detail-photo img').waitFor();
      await shot('11-detail-dunkel');
    }

    assert.deepEqual(errors, [], 'Fehler in der Konsole');
    step('Keine Fehler in der Konsole');
    console.log('\nAlle Tests bestanden.');
  } catch (err) {
    console.error('\n✗ Test fehlgeschlagen:', err.message);
    if (errors.length) console.error('Konsole:', errors);
    await page.screenshot({ path: path.join(shotDir || tmp, 'fehler.png') }).catch(() => {});
    process.exitCode = 1;
  } finally {
    await browser.close();
    server.close();
  }
})();
