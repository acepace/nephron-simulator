const { chromium } = require('playwright')
const assert = require('node:assert/strict'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url')
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || undefined,
    args: ['--no-sandbox'],
  })
  try {
    const p = await browser.newPage({
      viewport: { width: 320, height: 568 },
      offline: true,
      reducedMotion: 'reduce',
      hasTouch: true,
      isMobile: true,
    })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(9000)
    await p.goto(pathToFileURL(path.resolve(process.argv[2] || 'nephron_simulator.html')).href)
    const tap = async (action) =>
      p
        .locator('[data-a="' + action + '"]:visible')
        .first()
        .tap()
    await tap('diseases')
    await p.locator('#list [data-id=fan]').tap()
    await tap('targetpage:1:0')
    assert.match(await p.locator('.targetNav').innerText(), /2\s*\/\s*6/)
    await tap('targetpage:-1:0')
    await tap('targets:0')
    assert.equal(await p.locator('#modal .targetList button').count(), 36)
    await p.waitForTimeout(300)
    await p.screenshot({ path: 'chooser.png' })
    await tap('picktarget:0:urat')
    assert(await p.locator('.detail [data-target=urat]').isVisible())
    assert.equal(await p.locator('#modal').isVisible(), false)
    await p.screenshot({ path: 'urat.png' })
    console.log('Next, previous and a choice from all 36 proximal targets passed')
    for (const [width, height] of [
      [320, 568],
      [360, 760],
      [390, 844],
      [530, 320],
      [568, 320],
      [740, 360],
      [430, 932],
      [530, 850],
      [768, 1024],
    ]) {
      await p.setViewportSize({ width, height })
      await p.waitForTimeout(120)
      const x = await p.evaluate(() => {
        const issues = [],
          found = new Set(),
          required = new Set(),
          counts = {}
        let min = Infinity,
          n = 0
        for (const [k, names] of Object.entries(SEG)) {
          for (let cell = 0; cell < (cellNames[k] || ['']).length; cell++) {
            if (k === 'd1' && cell === 1) continue
            for (const [id, t] of atCell(k, cell)) required.add(t.key + ':' + id)
            focusSeg(k, false, k === 'd2' ? 1 : cell)
            const view = $('.view')
            const max = view.grid?.total || 1
            const pages = new Set()
            for (let j = 0; j < max; j++) {
              pages.add(view.grid?.index || 0)
              n++
              for (const e of $$('.detail .chan')) {
                const label = e.dataset.site + ':' + e.dataset.target
                found.add(label)
                const r = e.querySelector('.body').getBoundingClientRect()
                min = Math.min(min, r.height)
                if (r.height < 23.99) issues.push(['tiny', label, r.height])
                if (
                  document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('.chan') !== e
                )
                  issues.push(['covered', label])
              }
              if (max > 1) view.querySelector('[data-a^="targetpage:1:"]').click()
            }
            if (pages.size !== max) issues.push(['page count', k, cell])
          }
        }
        for (const label of required) if (!found.has(label)) issues.push(['absent', label])
        return {
          n,
          min,
          found: found.size,
          required: required.size,
          issues: issues.slice(0, 5),
          total: issues.length,
        }
      })
      console.log(width + 'x' + height, JSON.stringify(x))
      if (x.total) errors.push(x)
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
