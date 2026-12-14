// Screenshot + playtest driver. Serves game/ locally, drives real clicks
// in headless Chromium, fails on any console error, saves 4 screenshots.
// Run: node tests/shots.mjs
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '../../node_modules/playwright-core/index.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const gameRoot = join(here, '..', 'game');
const shotDir = join(here, '..', 'screenshots');

const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let path = decodeURIComponent(url.pathname);
  if (path === '/') path = '/index.html';
  const file = normalize(join(gameRoot, path));
  if (!file.startsWith(gameRoot) || !existsSync(file)) {
    res.writeHead(404); res.end('nope'); return;
  }
  const dot = file.lastIndexOf('.');
  res.writeHead(200, { 'content-type': types[file.slice(dot)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((resolve) => server.listen(0, resolve));
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH
    || `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`,
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
const errors = [];
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
page.on('pageerror', (err) => errors.push(String(err)));

async function shot(name, query) {
  await page.goto(`${base}/index.html${query}`, { waitUntil: 'load' });
  await page.waitForTimeout(650);
  await page.screenshot({ path: join(shotDir, name), type: 'jpeg', quality: 84 });
  console.log(`shot ${name}`);
}

// Cover first by name: the ford battle mid-charge with forecast showing.
await shot('1-ford-battle.jpg', '?demo=battle');
await shot('2-ruins-mage.jpg', '?demo=ruins');
await shot('3-opening.jpg', '?demo=start');
await shot('4-victory.jpg', '?demo=victory');

// Real play: click a blue move tile, end turns, let the AI fight back.
await page.goto(`${base}/index.html`, { waitUntil: 'load' });
await page.waitForTimeout(400);
const before = await page.evaluate(() => {
  const s = window.__lantern.state;
  return { round: s.round, active: s.activeId, heroes: s.units.filter((u) => u.side === 'hero' && u.hp > 0).length };
});
for (let turn = 0; turn < 14; turn++) {
  const box = await page.locator('#board').boundingBox();
  // Click near the active hero to select, then a tile ahead to move.
  await page.mouse.click(box.x + box.width * 0.30, box.y + box.height * 0.50);
  await page.waitForTimeout(160);
  await page.keyboard.press('e');
  await page.waitForTimeout(900);
  const done = await page.evaluate(() => Boolean(window.__lantern.state.winner));
  if (done) break;
}
const after = await page.evaluate(() => {
  const s = window.__lantern.state;
  return {
    round: s.round,
    winner: s.winner,
    heroesAlive: s.units.filter((u) => u.side === 'hero' && u.hp > 0).length,
    foesAlive: s.units.filter((u) => u.side === 'foe' && u.hp > 0).length,
    logLines: s.log.length,
  };
});
console.log('playtest before', JSON.stringify(before));
console.log('playtest after', JSON.stringify(after));
if (after.round <= before.round && !after.winner) throw new Error('game did not advance');
if (errors.length > 0) throw new Error(`console errors: ${errors.join(' | ')}`);
console.log('no console errors');
await browser.close();
server.close();
