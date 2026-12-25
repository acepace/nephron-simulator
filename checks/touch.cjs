const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || undefined,
    args: ['--no-sandbox'],
  })
  try {
    let p = await b.newPage({
      hasTouch: true,
      isMobile: true,
      offline: true,
      reducedMotion: 'reduce',
      viewport: { width: 390, height: 844 },
    })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.stack))
    p.setDefaultTimeout(9000)
    const resize = async (width, height) => {
      await p.setViewportSize({ width, height })
      await p.waitForTimeout(120)
    }
    await p.goto(
      require('node:url').pathToFileURL(
        require('node:path').resolve(process.argv[2] || './nephron_simulator.html'),
      ).href,
    )
    const ev = (fn) => p.evaluate(fn),
      tap = (s) => p.tap(s),
      toolbar = (a) => tap('#trail [data-a="' + a + '"]')
    await tap('#rail [data-a=diseases]')
    await p.fill('#search', 'gitelman')
    await tap('[data-id=git]')
    assert(await ev(() => $('#case').offsetWidth && !$('#labs').offsetWidth))
    await tap('.cellTabs [data-a="cell:1"]')
    assert(await ev(() => !!$('#target-0-d2-1-ncc') || !!$('#target-0-d2-0-ncc')))
    await toolbar('labs')
    await tap('[data-a="tab:indices"]')
    const field = '.quick [data-field=un]'
    await p.fill(field, '44')
    await p.locator('#idx-fena summary').tap()
    const value = await p.textContent('#idx-fena b')
    const verify = async () => {
      assert.equal(await p.inputValue(field), '44')
      assert.equal(await p.textContent('#idx-fena b'), value)
      assert(await ev(() => $('#idx-fena').open))
    }
    await toolbar('case')
    await toolbar('labs')
    await verify()
    await p.focus(field)
    for (let [w, h] of [
      [844, 390],
      [390, 844],
      [1280, 800],
      [768, 1024],
      [568, 320],
      [390, 844],
    ]) {
      await resize(w, h)
      await verify()
      assert(await ev(() => $('#labs').offsetWidth > 0))
      assert.equal(await ev(() => !!$('#case').offsetWidth), w === 1280 || w === 768)
    }
    console.log(
      'Touch search, DCT tabs, panel and orientation changes preserve edited sample, open formula and selected lab',
    )
    await tap('footer [data-a="system:1"]')
    assert.equal(await p.innerText('#extraTitle'), 'Mineral axis')
    await tap('footer [data-a="system:2"]')
    assert.equal(await p.innerText('#extraTitle'), 'Stone risk')
    await tap('footer [data-a="system:2"]')
    assert(await p.locator('#extra').isHidden())
    assert(await p.locator('#labs').isVisible())
    await verify()
    console.log('Touch switching and closing footer panels preserves the edited lab')
    await tap('.brand svg')
    assert(await ev(() => !S.ids.length && !Object.keys(S.overrides).length && $('#labs').hidden))
    await p.reload()
    assert(await ev(() => !S.ids.length && $('#case').hidden))
    await p.selectOption('#segmentPicker', 'ccd')
    for (let cell of [2, 1, 2]) {
      await tap('.cellTabs [data-a="cell:' + cell + '"]')
      await tap('#target-0-ccd-' + cell + '-pump')
      assert.equal(
        await p.innerText('#case .site small'),
        cell === 1 ? 'Apical · H ←' : 'Basolateral · H →',
      )
    }
    console.log('Touch α and β cell switching and site-specific pump directions passed')
    await resize(320, 568)
    await tap('#modes [data-a=compare]')
    assert(await ev(() => $('#labs').classList.contains('fold')))
    await toolbar('labs')
    assert(await ev(() => $('#labs table').offsetWidth > 0))
    await ev(() => focusSeg('ccd', false))
    await tap('.cellTabs [data-a="cell:2"]')
    assert(
      await ev(
        () =>
          $$('.view .cellTabs .on').length === 2 &&
          $$('.view .cellTabs .on').every((e) => e.innerText === 'β cell'),
      ),
    )
    await tap('#labs [data-a=fold]')
    assert(await ev(() => $('#labs').classList.contains('fold')))
    await toolbar('fit')
    await tap('#trail [data-a=picker]')
    assert(await p.locator('#modal').isVisible())
    console.log('Short comparison table, synchronized cell tabs and pair picker passed', errors)
    await p.keyboard.press('Escape')
    await tap('.brand span')
    assert(await ev(() => S.mode === 'explore' && !S.seg && $$('.view').length === 1))
    console.log('Touch reset with the logo and with the title alone passed')
    assert.deepEqual(errors, [])
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
