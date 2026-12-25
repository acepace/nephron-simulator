const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || undefined,
    args: ['--no-sandbox'],
  })
  try {
    const p = await b.newPage({
      hasTouch: true,
      offline: true,
      reducedMotion: 'reduce',
      viewport: { width: 390, height: 844 },
    })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.stack))
    await p.goto(
      require('node:url').pathToFileURL(
        require('node:path').resolve(process.argv[2] || './nephron_simulator.html'),
      ).href,
    )
    for (let [width, height] of [
      [390, 844],
      [844, 390],
      [320, 568],
      [1120, 720],
    ]) {
      await p.setViewportSize({ width, height })
      await p.waitForTimeout(75)
      const bad = await p.evaluate(() => {
        const failures = []
        for (const id of Object.keys(LESIONS)) {
          select(id)
          const targets = $$('.detail .hit,.detail .gain,.detail .highlight')
          if (!targets.length) failures.push([id, 'missing', S.seg, S.site])
          for (let t of targets) {
            const r = t.querySelector('.body').getBoundingClientRect()
            if (
              document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.chan') !== t
            )
              failures.push([id, 'obscured', t.id])
          }
          for (const el of $$('#trail, #case .scroll, footer'))
            if (el.scrollWidth > el.clientWidth + 2) failures.push([id, 'overflow', el.id || el.className])
        }
        reset()
        return failures
      })
      console.log([width, height], bad.length, bad.slice(0, 6))
    }
    console.log('Errors', errors.slice(0, 3))
    assert.deepEqual(errors, [])
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
