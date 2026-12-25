const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || undefined,
    args: ['--no-sandbox'],
  })
  try {
    const p = await browser.newPage({
      offline: true,
      viewport: { width: 1280, height: 780 },
      reducedMotion: 'reduce',
    })
    p.setDefaultTimeout(9000)
    let errors = []
    p.on('pageerror', (e) => {
      errors.push(e)
      console.log(e.stack)
    })
    p.on('request', (r) => {
      if (!r.url().startsWith('file:')) errors.push(r.url())
    })
    await p.goto(
      require('node:url').pathToFileURL(
        require('node:path').resolve(process.argv[2] || './nephron_simulator.html'),
      ).href,
    )
    const $$ = (s) => p.locator(s),
      click = async (s) => p.click(s),
      act = (a, context = '') => click(context + ' [data-a="' + a + '"]:visible'),
      ev = (fn, x) => p.evaluate(fn, x),
      shot = (id) => p.screenshot({ path: id + '.png' }),
      check = async (r) => {
        let rr = await ev(() => results(parts(0)))
        for (let [k, v] of Object.entries(r)) assert.equal(rr[k], v, k + ' ' + JSON.stringify(rr))
      },
      change = (a) => p.selectOption('#age', String(a))
    const select = async (id, kind = 'diseases', add = false, drag = false) => {
      if (!add) await act('reset')
      if (add) {
        await act('diseases', '#trail')
        if (kind !== 'diseases') await act(kind, '#drawer')
      } else await act(kind, '#rail')
      const name = await ev((id) => LESIONS[id].name, id)
      await p.fill('#search', name)
      if (drag) {
        await p.dragAndDrop('#list [data-id="' + id + '"]', '#maps', { targetPosition: { x: 694, y: 300 } })
      } else await act('select:' + id, '#list')
      assert.equal(await ev(() => S.ids.at(-1)), id)
    }
    const hit = async (seg, t, id, j = 0) => {
      await act('reset')
      await click('#seg-0-' + seg + ' .tag')
      await click('#target-0-' + seg + '-' + j + '-' + t)
      if (!(await ev((id) => S.ids.includes(id), id))) {
        if (
          !(await $$('#case [data-a="select:' + id + '"]')
            .first()
            .isVisible())
        )
          await click('#case summary')
        await act('select:' + id, '#case')
      }
      assert(await ev((id) => S.ids.includes(id), id), id)
    }
    console.log(
      'DB integrity',
      await ev(() => {
        let errors = []
        for (let [id, l] of Object.entries(LESIONS)) {
          for (let k of l.targets) if (!TARGETS[k]) errors.push([id, 'target', k])
          for (let k of l.segs.concat(l.steps.map((a) => a[0])))
            if (!SEG[k]) errors.push([id, 'segment', k])
          for (let k of Object.keys(l.labs)) if (!LABS[k]) errors.push([id, 'lab', k])
          if (l.mirror && !LESIONS[l.mirror]) errors.push([id, 'mirror', l.mirror])
          if (!l.tx || !l.stem || !l.test || !l.wrong) errors.push([id, 'missing'])
          let html = clinical(l) + labTable(phenotype(l)) + indices(phenotype(l))
          if (/undefined|NaN|Infinity/.test(html)) errors.push([id, 'bad numeric'])
        }
        for (let [k, t] of Object.entries(TARGETS))
          if (!Object.values(LESIONS).some((l) => l.targets.includes(k))) errors.push([k, 'no mapping'])
        return errors
      }),
    )
    if (process.argv.includes('ui')) {
      await act('compare')
      await shot('compare')
      await act('notes')
      await click('#seg-0-tal .tag')
      await shot('compz')
      await act('quiz')
      await shot('quiz')
      await act('reset')
      await hit('ccd', 'enac', 'pha1b')
      await shot('enact')
      await select('git')
      await act('fit', '#trail')
      await shot('gitfit')
      await act('reset')
      await p.setViewportSize({ width: 393, height: 852 })
      await shot('mobile')
      await select('git')
      await shot('mobilegit')
      await act('reset')
      await p.setViewportSize({ width: 1280, height: 720 })
      await shot('pc')
      return
    }
    await hit('tal', 'nk', 'b1')
    await check({
      k: '-',
      acid: 'Alkalosis',
      uca: '+',
      nc: '+',
      vol: '+',
      mg: '0',
      bp: 'Low/normal',
      ren: '+',
      ald: '+',
      pge: '+',
    })
    await hit('d1', 'ncc', 'git')
    await check({ k: '-', mg: '-', uca: '-', vol: '0', nc: 'Absent', pge: '0' })
    await hit('d1', 'wnk4', 'gordon')
    await check({ k: '+', bic: '-', ren: '-', bp: '+', uca: '+' })
    await hit('ccd', 'enac', 'pha1b')
    await check({ k: '+', bic: '-', ren: '++', ald: '++', uk: '-', sweat: '++' })
    if (!(await $$('#case [data-a="select:liddle"]').first().isVisible())) await click('#case summary')
    await act('select:liddle', '#case')
    await check({ k: '-', bic: '+', bp: '+' })
    await hit('tal', 'barttin', 'b4')
    await check({ mg: '--', nc: 'Absent' })
    await hit('d1', 'trpm', 'trpm')
    await check({ mg: '--', ca: '-' })
    await hit('tal', 'cl16', 'fhh16')
    await check({ mg: '-', uca: '+', nc: '+' })
    await hit('ccd', 'v2', 'ndi')
    await check({ na: '+', dd: 'No response' })
    if (!(await $$('#case [data-a="select:nsiad"]').first().isVisible())) await click('#case summary')
    await act('select:nsiad', '#case')
    await check({ na: '-', avp: 'Undetectable' })
    await change(0)
    await hit('tal', 'romk', 'b2')
    await check({ k: '+' })
    await change(2)
    await check({ k: '-' })
    console.log('1–9 OK')
    await act('compare')
    for (let k of ['k', 'acid', 'ren', 'ald'])
      assert(await $$('#labs tr.shared[data-lab=' + k + ']').count())
    for (let k of ['uca', 'mg', 'vol', 'nc', 'onset'])
      assert(await $$('#labs tr.diff[data-lab=' + k + ']').count())
    await act('reset')
    await select('git')
    assert.equal(await ev(() => S.seg), 'd1')
    assert.equal(await $$('.call').count(), 5)
    await act('step:0', '#case')
    await act('step:1', '#case')
    assert.equal(await ev(() => S.seg), 'g')
    await act('fit', '#trail')
    await shot('stepped')
    for (let [id, ks] of [
      ['b3', ['tal', 'd1']],
      ['b2', ['tal', 'ccd']],
    ]) {
      await select(id)
      for (let k of ks) assert(await $$('#seg-0-' + k + '.active').count())
    }
    for (let card of ['case', 'labs']) {
      let rect = await $$('#' + card + ' .panelHead').boundingBox()
      await p.mouse.move(rect.x + 48, rect.y + 15)
      await p.mouse.down()
      await p.mouse.move(rect.x + (card === 'case' ? 148 : -65), rect.y + 55, { steps: 5 })
      await p.mouse.up()
      assert(await $$('#' + card + '[data-moved]').count())
      await act('close', '#' + card)
    }
    await act('fit', '#trail')
    await p.mouse.move(530, 355)
    await p.mouse.wheel(0, -200)
    await p.waitForTimeout(70)
    assert(await ev(() => camera.z > 1))
    console.log('10–13 OK')
    await select('gent', 'drugs', false, true)
    await check({ mg: '-', p: '-', k: '-', vol: 'Non-oliguric' })
    await select('tmp', 'drugs', false, true)
    await check({ cr: '+' })
    assert.match(await $$('#case').textContent(), /no injury/)
    await select('loop', 'drugs')
    await select('nsaid', 'drugs', true)
    await select('ace', 'drugs', true)
    assert.match(await $$('#case').textContent(), /Triple whammy/)
    await shot('triple')
    await select('nsaid', 'drugs')
    await select('dehyd', 'states', true)
    await check({ cr: '++' })
    await act('compare')
    await act('picker')
    await act('pair:15')
    for (let k of ['post', 'saline']) assert(await $$('#labs tr.diff[data-lab=' + k + ']').count())
    await select('cni', 'drugs')
    await select('ckd4', 'states', true)
    await check({ k: '++', p: '+', fg: '++', pth: '++' })
    console.log('14–16 OK')
    for (let [id, match] of [
      ['drta', 'Calcium phosphate'],
      ['keto', 'Uric acid'],
      ['b1', 'Nephrocalcinosis'],
      ['git', 'No specific pattern'],
    ]) {
      await select(id)
      let s = await ev(() => stoneRisk(results(parts(0)), parts(0), true).title)
      assert(s.includes(match), s)
    }
    await act('reset')
    await act('stones')
    await act('reverse:0')
    assert((await $$('.anat.active').count()) > 4)
    await act('reset')
    await change(3)
    await act('labs')
    await act('tab:indices')
    await p.fill('.quick [data-field=uca]', '41')
    assert.match(await $$('#idx-ca+.reason').textContent(), /High/)
    await change(1)
    assert.match(await $$('#idx-ca+.reason').textContent(), /Within band/)
    await p.check('[data-flag=ket]')
    assert(await $$('#idx-uag.invalid').count())
    await p.uncheck('[data-flag=ket]')
    await p.fill('.quick [data-field=un]', '15')
    assert(await $$('#idx-uag.invalid').count())
    await p.check('[data-flag=diur]')
    assert(await $$('#idx-fena.invalid').count())
    await change(0)
    await p.check('#preterm')
    assert(await $$('#idx-ttkg.invalid').count())
    await change(2)
    await click('#labs details:has([data-field=up]) summary')
    await p.fill('[data-field=up]', '1')
    assert(await $$('#idx-tmp.invalid').count())
    await select('siadh', 'states')
    await act('tab:indices')
    await act('correct')
    assert.match(await $$('#idx-feur').textContent(), /7 %/)
    console.log('17–20 OK')
    await act('quiz')
    await act('hard')
    assert.equal(await $$('#quiz [data-lab]').count(), 3)
    let q = await ev(() => {
      let id = qPool[Q.id]
      return [id, ...TARGETS[id].loc[0]]
    })
    await click('#seg-0-' + q[1] + ' .tag')
    await click('#target-0-' + q[1] + '-' + q[2] + '-' + q[0])
    assert(await ev(() => Q.correct))
    await act('next', '#trail')
    await act('indexq')
    await act('answer:0')
    await select('dehyd', 'states')
    await select('nsaid', 'drugs', true)
    await p.reload()
    await p.waitForSelector('#case h2')
    assert.deepEqual(await ev(() => S.ids), ['dehyd', 'nsaid'])
    assert.equal(errors.length, 0)
    console.log('Quiz and storage OK')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
