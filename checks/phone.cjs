const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || undefined,
    args: ['--no-sandbox'],
  })
  try {
    const p = await b.newPage({
      offline: true,
      viewport: { width: 360, height: 760 },
      reducedMotion: 'reduce',
      isMobile: true,
      hasTouch: true,
    })
    p.setDefaultTimeout(9000)
    p.on('pageerror', (e) => console.log('error', e.message))
    await p.goto(
      require('node:url').pathToFileURL(
        require('node:path').resolve(process.argv[2] || './nephron_simulator.html'),
      ).href,
    )
    const click = (s) => p.locator(s).first().tap(),
      act = (a, sc = '') => click(sc + ' [data-a="' + a + '"]:visible')
    for (const [width, height, id] of [
      [360, 760, 'git'],
      [360, 760, 'fan'],
      [320, 568, 'fan'],
      [390, 844, 'b1'],
    ]) {
      await p.setViewportSize({ width, height })
      await act('reset', 'header')
      await act('diseases', '#rail')
      await click('#list [data-id="' + id + '"]')
      for (const zoom of [0, 1, 2]) {
        if (zoom) await act('plus', '#trail')
        await p.waitForTimeout(300)
        const obs = await p.evaluate(() => {
          const all = Array.from(document.querySelectorAll('#maps [data-target]'))
            .map((e) => {
              const r = e.getBoundingClientRect(),
                x = r.x + r.width / 2,
                y = r.y + r.height / 2
              return {
                id: e.dataset.target,
                h: r.height,
                w: r.width,
                x,
                y,
                hit: document.elementFromPoint(x, y)?.closest('[data-target]') === e,
              }
            })
            .filter((e) => e.hit)
          const a = all.map((e) => e.h).sort((a, b) => a - b)
          return {
            count: a.length,
            min: a[0],
            median: a[Math.floor(a.length / 2)],
            under24: a.filter((h) => h < 24).length,
            docWidth: document.body.scrollWidth,
          }
        })
        console.log(width, height, id, zoom, JSON.stringify(obs))
        if (!zoom) await p.screenshot({ path: id + width + '.png' })
      }
    }
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
