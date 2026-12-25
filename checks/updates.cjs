// Count computations within one synchronous user action. The instrumentation
// runs only in the test page and is removed on reload.
const { chromium } = require('playwright')
const { resolve } = require('node:path')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')

async function observe(browser, html) {
  const page = await browser.newPage({
    offline: true,
    reducedMotion: 'reduce',
    viewport: { width: 1440, height: 900 },
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  try {
    await page.goto(pathToFileURL(resolve(html)).href)
    const result = await page.evaluate(() => {
      const counts = {}
      let calls
      for (const key of ['interactions', 'sample', 'assess', 'stoneRisk']) {
        const fn = window[key]
        window[key] = (...args) => {
          if (calls) calls[key] = (calls[key] ?? 0) + 1
          return fn(...args)
        }
      }
      function track(key, action) {
        calls = {}
        action()
        counts[key] = calls
        calls = null
      }
      function set(selector, value, type = 'input') {
        const el = $(selector)
        el.value = value
        el.dispatchEvent(new Event(type, { bubbles: true }))
      }
      function reading() {
        return {
          ratio: $('#idx-ca').textContent,
          fields: $$('[data-field="uca"]').map((el) => [el.value, el.getAttribute('aria-invalid')]),
          risk: $('#extra').textContent,
          map: $('.view .marks').textContent,
          footer: $('footer').textContent,
        }
      }
      track('select', () => select('fan'))
      track('open panel', () => system(2))
      track('switch', () => select('git'))
      track('age', () => set('#age', '1', 'change'))
      $('[data-a="tab:indices"]').click()
      const original = reading()
      track('creatinine', () => set('[data-field="uc"]', 100))
      track('calcium', () => set('[data-field="uca"]', 122))
      const edited = reading()
      track('missing', () => set('[data-field="uca"]', ''))
      const missing = reading()
      track('reset inputs', () => $('[data-a="clearinputs"]').click())
      const restored = reading()
      track('drug', () => select('gent'))
      track('duration', () => set('#days', 2, 'change'))
      set('#days', 0, 'change')
      const duration = $('#days').value
      return { counts, views: { original, edited, missing, restored }, duration }
    })
    assert.equal(result.duration, '2')
    await page.reload()
    const stored = await page.evaluate(() => [S.ids, S.exposureDays.gent, S.tracked.gent])
    assert.deepEqual(stored, [['gent'], 2, true])
    for (const bad of ['{', '["unknown-case"]']) {
      await page.evaluate((value) => localStorage.setItem('nephron.last', value), bad)
      await page.reload()
      assert.deepEqual(await page.evaluate(() => S.ids), [])
    }
    assert.deepEqual(errors, [])
    return result
  } finally {
    await page.close()
  }
}

async function main() {
  const [html, prior] = process.argv.slice(2)
  const browser = await chromium.launch({ args: ['--no-sandbox'] })
  try {
    const { counts, views } = await observe(browser, html || 'nephron_simulator.html')
    if (prior) {
      const before = await observe(browser, prior)
      assert.deepEqual(views, before.views)
      console.log('previous', JSON.stringify(before.counts))
    }
    console.log('current', JSON.stringify(counts))
    for (const [key, value] of Object.entries(counts)) {
      assert.deepEqual(value, { interactions: 1, sample: 1, assess: 1, stoneRisk: 1 }, key)
    }
    const { original, edited, missing, restored } = views
    assert.deepEqual(restored, original)
    assert.deepEqual(edited.fields, [
      ['122', 'false'],
      ['122', 'false'],
    ])
    assert.deepEqual(missing.fields, [
      ['', 'true'],
      ['', 'true'],
    ])
    assert.match(edited.ratio, /1\.22 mg\/mg/)
    assert.match(edited.risk, /1\.22 mg\/mg/)
    assert.match(edited.map, /Calcium oxalate/)
    assert.match(edited.footer, /Calcium oxalate/)
    assert.match(missing.ratio, /Unavailable/)
    assert.match(missing.risk, /Check inputs/)
    assert.equal(missing.map, '')
    assert.match(missing.footer, /Check inputs/)
    console.log(
      Object.keys(counts).length,
      'single assessments, synchronized views and session recovery passed',
    )
  } finally {
    await browser.close()
  }
}
main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
