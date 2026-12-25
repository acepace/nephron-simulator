const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  let browser = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || undefined,
    args: ['--no-sandbox'],
  })
  try {
    let p = await browser.newPage({ viewport: { width: 1280, height: 720 }, offline: true, hasTouch: true })
    let errors = []
    p.on('pageerror', (e) => errors.push(e))
    p.setDefaultTimeout(9000)
    await p.addInitScript(() =>
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new Error('Storage is blocked')
        },
      }),
    )
    await p.goto(
      require('node:url').pathToFileURL(
        require('node:path').resolve(process.argv[2] || './nephron_simulator.html'),
      ).href,
    )
    const click = (s) => p.click(s),
      wait = () => p.waitForTimeout(380),
      ev = (fn) => p.evaluate(fn)
    const brand = p.getByRole('button', { name: /Nephron Simulator.*Reset case/ })
    const assertOverview = async () => {
      assert(await ev(() => S.mode === 'explore' && !S.ids.length && !S.seg && !S.drawer))
      assert(await ev(() => camera.z === 1 && $$('.view').length === 1 && $$('.card').every((c) => c.hidden)))
    }
    await p.dblclick('#seg-0-tal .tag')
    await wait()
    console.log(await ev(() => [S.seg, camera]))
    assert(await ev(() => S.seg === 'tal' && camera.z === 3.2))
    await click('#target-0-tal-0-nk')
    await wait()
    await click('#trail [data-a=plus]')
    assert(await ev(() => camera.z > 3.8))
    console.log('Normal animation, double click, storage denied OK')
    await brand.locator('svg').click()
    await assertOverview()
    let c = await p.context().newCDPSession(p)
    for (let delta of [0, 10, 25, 50, 70, 90]) {
      await c.send('Input.dispatchTouchEvent', {
        type: delta ? 'touchMove' : 'touchStart',
        touchPoints: [
          { x: 525 - delta, y: 368, id: 1 },
          { x: 665 + delta, y: 368, id: 2 },
        ],
      })
    }
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await wait()
    assert(await ev(() => camera.z > 1.3))
    console.log('pinch OK')
    await click('#prefs [data-a=reset]')
    await assertOverview()
    await click('[data-a=compare]')
    await click('#seg-0-tal .tag')
    await wait()
    let boxes = await p
      .locator('.atlas')
      .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('viewBox')))
    assert.equal(boxes[0], boxes[1])
    await brand.press('Enter')
    await assertOverview()
    await click('[data-a=drugs]')
    await p.fill('#search', 'gentamicin')
    await p.dragAndDrop('#list [data-id="gent"]', '#maps', { targetPosition: { x: 585, y: 338 } })
    await wait()
    assert.equal(await ev(() => S.ids.at(-1)), 'gent')
    assert(await ev(() => $('#case').textContent.includes('NINJA surveillance')))
    await p.fill('#days', '2')
    await p.keyboard.press('Tab')
    assert(await ev(() => !$('#case').textContent.includes('NINJA surveillance')))
    console.log('Sync, drag and days OK')
    await brand.locator('span').click()
    await assertOverview()
    await click('[data-a=quiz]')
    await click('#seg-0-p1 .tag')
    await wait()
    await click('#target-0-p1-0-nhe')
    await wait()
    assert.equal(await ev(() => Q.correct), false)
    assert(await ev(() => $('#quiz').textContent.includes('Your choice')))
    console.log('Wrong answer chains OK')
    await brand.press('Space')
    await assertOverview()
    console.log('Logo, title and keyboard reset from Explore, Compare and Quiz OK')
    await click('[data-a=labs]')
    await click('[data-a="tab:indices"]')
    await p.selectOption('#age', '3')
    await p.fill('.quick [data-field=uca]', '41')
    assert.equal(await ev(() => $('#idx-ca b').textContent), '0.5 mg/mg')
    assert.match(await ev(() => $('#idx-ca+.reason').textContent), /High/)
    await p.selectOption('#age', '1')
    assert.equal(await ev(() => $('#idx-ca b').textContent), '0.5 mg/mg')
    assert.match(await ev(() => $('#idx-ca+.reason').textContent), /Within band/)
    console.log('Fixed Ca/Cr 0.5 correctly reclassified')
    const keptFocus = await ev(() => {
      const button = $('#labs [data-a="fold"]')
      button.focus()
      $('#labs .scroll').scrollTop = 80
      select('git')
      return (
        button === document.activeElement &&
        $('#labs .scroll').scrollTop === 0 &&
        $('#labsTitle').textContent.includes('Infant') &&
        $('#labs [data-a="tab:results"]').getAttribute('aria-pressed') === 'true'
      )
    })
    assert(keptFocus)
    await p.keyboard.press('Space')
    assert.equal(await p.getAttribute('#labs [data-a="fold"]', 'aria-expanded'), 'false')
    await brand.click()
    await assertOverview()
    assert.equal(await p.inputValue('#age'), '1')
    await click('#rail [data-a="labs"]')
    assert.equal(await p.getAttribute('#labs [data-a="fold"]', 'aria-expanded'), 'true')
    assert(await p.locator('#labsBody').isVisible())
    console.log('Panel focus, scroll reset, keyboard collapse and reopening OK')
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
