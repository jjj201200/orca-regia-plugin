// Optional browser regression. With Playwright and Chromium available to Node, run from the repo root:
// node --import "$ORCA_TEST_REGISTER" demo/tooltip.mjs  (point ORCA_TEST_REGISTER at orca-test-register.mjs)
// The loader resolves the same TypeScript imports as "orca plugin test". No running host or server.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { BOTS, HOME, demoCli } from './demo.mjs'
import { componi, normaCli } from '../src/norma'
import { NEUTRE } from '../src/opzioni'

const { chromium } = createRequire(import.meta.url)('playwright')
const now = Date.now()
const c = demoCli(now), perBot = {}
for (const { id } of Object.values(BOTS)) {
  perBot[id] = { item: c[`bot item list --bot ${id}`], lavori: c[`bot work list --bot ${id}`], chat: c[`bot chats --bot ${id}`] }
}
const parte = normaCli({ bots: c['bot list'].bots, perBot, schede: c['worktree ps --limit 300'].worktrees, automazioni: c['automations list'].automations, posta: c['orchestration inbox --limit 40 --full'].messages }, HOME)
const quadro = componi({ adesso: now, cli: { parte, quando: now, errore: null }, motore: { parte: null, errore: null }, motoreSpento: true, api: { workspaces: null }, botInArrivo: [], casa: HOME, opzioni: NEUTRE })

const browser = await chromium.launch()
try {
  for (const locale of ['en', 'zh-CN']) {
    const page = await browser.newPage({ viewport: { width: 480, height: 920 }, locale, reducedMotion: 'reduce' })
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url())
      if (url.origin !== 'https://panel.invalid' || !/^\/(marchi\/)?[\w.]+\.(html|css|js|svg)$/.test(url.pathname)) return route.abort()
      return route.fulfill({ path: 'panel' + url.pathname })
    })
    await page.addInitScript((data) => {
      window.orca = { plugin: { on() {}, async request(name) { return name === 'regia.quadro' ? data : null } } }
    }, quadro)
    await page.goto('https://panel.invalid/index.html')
    assert.equal(await page.locator('html').getAttribute('lang'), locale)
    const bot = ({ name }) => page.locator(`.diagramma .nodo[data-k="nodo:${name}"]:visible`)
    const tip = page.getByRole('tooltip')
    const right = bot(BOTS.pixel), left = bot(BOTS.atlas)
    await right.hover()
    const first = await tip.boundingBox()
    // A shorter tooltip near the right edge used to squeeze the next one.
    await bot(BOTS.bolt).hover()
    await right.hover()
    const box = await tip.boundingBox()
    assert.equal(box.width, first.width)
    assert.equal(box.height, first.height)
    assert.ok(box.x + box.width < (await right.boundingBox()).x)
    await right.hover({ position: { x: 10, y: 25 } })
    assert.deepEqual(await tip.boundingBox(), box)
    await left.hover()
    const anchor = await left.boundingBox()
    assert.ok((await tip.boundingBox()).x > anchor.x + anchor.width)
    await page.keyboard.press('Escape')
    assert.ok(await tip.isHidden())
    await page.keyboard.press('Tab')
    await right.focus()
    assert.deepEqual(await tip.boundingBox(), box)
    await page.keyboard.press('Escape')

    await page.setViewportSize({ width: 176, height: 920 })
    await right.hover()
    const narrow = await tip.boundingBox()
    const node = await right.boundingBox()
    assert.ok(narrow.x >= 4 && narrow.x + narrow.width <= 172)
    assert.ok(narrow.y >= node.y + node.height && narrow.y + narrow.height <= 916)
    assert.ok(await tip.evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight))

    // Large text can exceed the whole panel. Keep the last line reachable without stealing wheel events.
    await page.addStyleTag({ content: '.fumetto { font-size: 44px }' })
    await right.hover({ position: { x: node.width / 2, y: node.height * 0.95 } })
    assert.ok(await tip.evaluate((el) => el.scrollTop > 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - 1))
    await page.keyboard.press('ArrowUp')
    assert.ok(await tip.evaluate((el) => el.scrollTop + el.clientHeight < el.scrollHeight - 1))
    await page.mouse.wheel(0, 80)
    await tip.waitFor({ state: 'hidden' })
    assert.ok(await page.evaluate(() => scrollY > 0))
    await page.close()
  }
} finally {
  await browser.close()
}
