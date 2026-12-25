const assert = require('node:assert/strict')
const { chromium } = require('playwright'),
  fs = require('node:fs'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url')
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || undefined,
    args: ['--no-sandbox'],
  })
  try {
    const p = await b.newPage({
      offline: true,
      viewport: { width: 1366, height: 860 },
      reducedMotion: 'reduce',
    })
    p.setDefaultTimeout(9000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    await p.goto(pathToFileURL(path.resolve(process.argv[2] || './nephron_simulator.html')).href)
    const click = (s) => p.locator(s).first().click(),
      act = (a, sc = '') => click(sc + ' [data-a="' + a + '"]:visible')
    async function choose(kind, id, add = false) {
      if (!add) {
        await act('reset', 'header')
        await act(kind, '#rail')
      } else {
        await act('diseases', '#trail')
        if (kind !== 'diseases') await act(kind, '#drawer')
      }
      await click('#list [data-id="' + id + '"]')
    }
    const tab = (t) => act('tab:' + t, '#labs'),
      result = () => tab('results'),
      index = () => tab('indices')
    const results = {}
    const snap = async (label) => {
      const item = await p.evaluate((label) => {
        const q = (s) => document.querySelector(s),
          elements = (s) => [...document.querySelectorAll(s)],
          txt = (s) => q(s)?.innerText
        return {
          label,
          age: q('#age').value,
          trail: txt('#trail'),
          diagnosis: txt('#case h2'),
          case: txt('#case'),
          footer: txt('footer'),
          extra: q('#extra').hidden ? null : txt('#extra'),
          labs: txt('#labs'),
          labsMap: Object.fromEntries(
            elements('#labs [data-lab],#labs [data-unavailable]').map((e) => [
              e.dataset.lab || e.dataset.unavailable,
              e.querySelector('b').textContent,
            ]),
          ),
          fields: Object.fromEntries(
            elements('#labs [data-field]').map((e) => [e.dataset.field, e.valueAsNumber]),
          ),
          idx: Object.fromEntries(
            elements('#labs .idx').map((e) => [e.id.slice(4), e.querySelector('summary b').textContent]),
          ),
          details: elements('#idx-ca,#idx-ca24,#idx-feb,#idx-feur,#urateResponse').map((e) => [
            e.textContent,
            e.nextElementSibling?.textContent?.slice(0, 130),
          ]),
        }
      }, label)
      fs.appendFileSync('ui.ndjson', JSON.stringify(item) + '\n')
      results[label] = item
    }
    fs.writeFileSync('ui.ndjson', '')
    for (const [base, kind, id] of [
      ['b1', 'drugs', 'lith'],
      ['gordon', 'states', 'dka'],
      ['pha1b', 'drugs', 'lith'],
      ['liddle', 'drugs', 'spir'],
      ['geller', 'drugs', 'spir'],
      ['b1', 'drugs', 'loop'],
    ]) {
      await choose('diseases', base)
      await choose(kind, id, true)
      await result()
      await snap(base + '+' + id)
      if (['spir', 'loop'].includes(id)) {
        await choose('states', 'ckd1', true)
        await result()
        await snap(base + '+' + id + '+ckd1')
      } else {
        await index()
        await snap(base + '+' + id + '-indices')
      }
    }
    await choose('diseases', 'idioca')
    await index()
    await snap('before')
    const fill = async (key, val) => {
      const field = p.locator('#labs [data-field=' + key + ']:visible').first()
      if (!(await field.count()))
        await p
          .locator('#labs details')
          .filter({ hasText: 'Edit all sample values' })
          .first()
          .locator('summary')
          .first()
          .click()
      await field.fill(String(val))
      await field.press('Tab')
      await p.waitForTimeout(80)
    }
    await fill('uca', 5.2)
    await snap('spot')
    await act('system:2', 'footer')
    await snap('stone-spot')
    await act('system:2', 'footer')
    await fill('ca24', 151)
    await fill('ca24', 150)
    await snap('same')
    await act('system:2', 'footer')
    await snap('stone-same')
    const lab = (k) => results[k].labsMap
    for (const [a, key, dir, v] of [
      ['b1+lith', 'cl', '↑', 112],
      ['gordon+dka', 'cl', '↓', 93],
      ['pha1b+lith', 'sosm', '↔', 290],
    ]) {
      assert.equal(lab(a)[key], dir)
      assert.equal(results[a + '-indices'].fields[key === 'cl' ? 'cl' : 'po'], v)
    }
    for (const a of ['liddle+spir', 'geller+spir', 'b1+loop']) {
      for (const k of ['k', 'cl', 'bp', 'bic', 'acid', 'ren', 'ald', 'uca'])
        assert.equal(lab(a)[k], lab(a + '+ckd1')[k], a + ' ' + k)
      assert.doesNotMatch(
        results[a + '+ckd1'].case,
        /Additive effects on Potassium|cancel or mask abnormalities in Potassium/,
      )
    }
    const u = results['stone-spot'],
      v = results['stone-same']
    assert.deepEqual(u.fields, v.fields)
    assert.deepEqual(u.idx, v.idx)
    assert.equal(u.extra, v.extra)
    assert.match(u.extra, /Calcium oxalate/)
    assert.match(u.extra, /Spot and timed calcium disagree/)
    assert.match(u.extra, /Calcium \/ Cr[\s\S]{0,33}↔/)
    console.log('Blood directions, neutral third layers, one-field and two-field calcium edits passed')
    await choose('diseases', 'idioca')
    await index()
    await fill('ca24', 50)
    await act('system:2', 'footer')
    await snap('day-low')
    assert.match(results['day-low'].extra, /Spot and timed calcium disagree/)
    assert.match(results['day-low'].extra, /Calcium \/ Cr[\s\S]{0,33}↑/)
    await choose('states', 'siadh')
    await choose('states', 'ckd4', true)
    await result()
    await snap('SIADH+G4')
    await tab('tests')
    await act('trial:saline', '#labs')
    await snap('saline')
    await index()
    await snap('correct-before')
    const unavailable = async (a) =>
      assert.equal(await p.locator('#labs [data-a="' + a + '"]:enabled').count(), 0, a)
    await unavailable('correct')
    assert.equal(lab('SIADH+G4').post, 'Unavailable')
    assert.match(results.saline.labs, /preserved filtration/)
    assert.doesNotMatch(results.saline.labs, /See FE-urate/)
    assert.match(results['correct-before'].labs, /preserved filtration/)
    await choose('states', 'siadh')
    await index()
    await fill('na', 140)
    await fill('cl', 106)
    await fill('po', 287)
    await snap('sodium-normal')
    await unavailable('correct')
    assert.match(results['sodium-normal'].labs, /hypotonic hyponatremia/)
    for (const id of ['siadh', 'csw']) {
      await choose('states', id)
      await index()
      await fill('na', 128)
      await fill('po', 265)
      await snap(id + '-before')
      await act('correct', '#labs')
      await snap(id + '-after')
      assert.equal(results[id + '-after'].idx.feur, id === 'siadh' ? '7 %' : '16 %')
      await unavailable('load')
      await act('correct', '#labs')
      await snap(id + '-restored')
      assert.deepEqual(results[id + '-before'].fields, results[id + '-restored'].fields)
    }
    console.log(
      'G4, normonatremia, preserved-filtration SIADH and salt wasting, baseline restoration passed',
    )
    await choose('diseases', 'b1')
    await index()
    await snap('bartter-before')
    await unavailable('load')
    assert.equal(results['bartter-before'].fields.h, 33)
    await choose('diseases', 'prta')
    await index()
    await fill('h', 31)
    await unavailable('load')
    await fill('h', 17)
    await act('load', '#labs')
    await snap('prta-after')
    assert.equal(results['prta-after'].idx.feb, '18 %')
    await act('load', '#labs')
    await snap('prta-restored')
    assert.equal(results['prta-restored'].fields.h, 17)

    await choose('drugs', 'gentFan')
    const days = p.locator('#days')
    await days.fill('1')
    await days.press('Tab')
    await result()
    await snap('gent-1d')
    await index()
    await act('load', '#labs')
    await snap('gent-loaded')
    await days.fill('6')
    await days.press('Tab')
    await snap('gent-progressed')
    assert.equal(results['gent-progressed'].fields.h, 16)
    await act('load', '#labs')
    await snap('gent-day6-loaded')
    assert.equal(results['gent-day6-loaded'].idx.feb, '18 %')
    await choose('drugs', 'gent')
    await days.fill('1')
    await days.press('Tab')
    await result()
    await snap('gent-standard-1d')
    await index()
    await act('load', '#labs')
    await snap('gent-standard-loaded')
    assert.equal(results['gent-loaded'].idx.feb, '2 %')
    assert.equal(results['gent-standard-loaded'].idx.feb, '2 %')
    console.log(
      'Alkalosis guard, restoration, aminoglycoside duration and active proximal bicarbonate loss passed',
    )
    await act('reset', 'header')
    await act('help', 'header')
    await act('audit', '#modal')
    const report = await p.locator('#modal').innerText()
    assert.match(report, /All [0-9,]+ checks passed/)
    assert.deepEqual(errors, [])
    console.log(report.split('\n').slice(0, 2).join(' '))
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
