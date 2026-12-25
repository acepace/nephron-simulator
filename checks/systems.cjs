const assert = require('node:assert/strict')
require('./runner.cjs')(async ({ p, act, ev, save }) => {
  const data = {}
  const choose = async (k, id) => {
    await act('reset')
    await act(k, '#rail')
    await p.locator('#list [data-id="' + id + '"]').click()
  }
  const field = async (k, value) => p.locator('.inputs [data-field="' + k + '"]').fill(String(value))
  const openInputs = async () => {
    await act('tab:indices', '#labs')
    await p.getByText('Edit all sample values', { exact: true }).click()
  }
  const text = (sel) => p.locator(sel).innerText()
  const info = (k) => text('#idx-' + k + ' + .reason')
  const lab = (scope, k) => text('#' + scope + ' tr[data-lab="' + k + '"] td:last-child')
  const systemNames = ['RAAS & pressure', 'Mineral axis', 'Stone risk']
  const checkSystem = async (index = -1) => {
    assert.equal(await p.locator('#extra').isVisible(), index >= 0)
    if (index >= 0) assert.equal(await text('#extraTitle'), systemNames[index])
    assert.deepEqual(
      await ev(() => $$('footer button').map((b) => b.getAttribute('aria-expanded'))),
      systemNames.map((_, i) => String(i === index)),
    )
  }
  const checkControls = async () => {
    assert.deepEqual(
      await ev(() =>
        [...document.querySelectorAll('button,select,input,summary,a[href],[role=button]')]
          .filter((e) => !e.id || document.getElementById(e.id) !== e)
          .map((e) => e.outerHTML.slice(0, 75)),
      ),
      [],
    )
  }
  await choose('diseases', 'git')
  const locations = () =>
    ev(() => {
      const anchors = $$('.notes [data-anchor]').map((x) => x.dataset.anchor)
      const row = $('.dockRow')
      const cards = $$('.call').map((c) => {
        const rect = c.getBoundingClientRect()
        return [
          c.dataset.site,
          anchors.includes(c.dataset.site),
          c.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + 19)),
        ]
      })
      return { cards, anchors, overflow: row ? row.scrollWidth - row.clientWidth : 0 }
    })
  data.initial = await locations()
  assert.equal(data.initial.anchors.length, 5)
  assert.equal(data.initial.overflow, 0)
  assert(data.initial.cards.every(([, a, b]) => a && b))
  await checkControls()
  await p.locator('.call[data-site="g"] .x').click()
  assert.equal((await locations()).anchors.length, 4)
  await act('notes', '#trail')
  await act('notes', '#trail')
  assert.equal((await locations()).anchors.length, 5)
  for (let i = 0; i < 3; i++) {
    await act('system:' + i, 'footer')
    await act('system:' + i, 'footer')
    await checkSystem()
    await act('system:' + i, 'footer')
    await checkSystem(i)
    await act('tab:indices', '#labs')
    await act('tab:results', '#labs')
  }
  await p.keyboard.press('Escape')
  await checkSystem()
  const stones = p.locator('footer [data-a="system:2"]')
  await stones.press('Enter')
  await checkSystem(2)
  await p.keyboard.press('Space')
  await checkSystem()
  await act('system:0', 'footer')
  await act('close', '#extra')
  await checkSystem()
  await act('system:0', 'footer')
  await openInputs()
  await field('ald', 1)
  await field('ren', 0.1)
  await checkSystem(0)
  assert.equal(await lab('extra', 'ald'), '1 ng/dL')
  assert.equal(await lab('extra', 'ren'), '0.1 ng/mL/h')
  assert.match(await info('arr'), /Both suppressed/)
  data.editedPressure = await text('#extra')
  await field('ren', '')
  assert.match(await text('footer'), /Renin Unavailable/)
  assert.equal(await lab('extra', 'ren'), 'Unavailable')
  assert.match(await text('#idx-arr'), /Unavailable/)
  await checkControls()
  await act('system:0', 'footer')
  await field('ren', 0.1)
  await checkSystem()
  await act('system:1', 'footer')
  await field('ca', 11.2)
  await field('p', 7.8)
  assert.match(await lab('extra', 'ca'), /11.2 mg\/dL \[2.79 mmol\/L\]/)
  assert.match(await lab('extra', 'p'), /7.8 mg\/dL \[2.52 mmol\/L\]/)
  await field('p', '')
  assert.equal(await lab('extra', 'p'), 'Unavailable')
  await act('system:2', 'footer')
  await field('cit24', 320)
  assert.equal(await lab('extra', 'cit'), '↓')
  await p.locator('[data-flag=girl]').check()
  assert.equal(await lab('extra', 'cit'), '↔')
  await field('ox24', 46)
  await field('cit24', '')
  data.incomplete = await text('#extra')
  assert.equal(await lab('extra', 'ox'), '↑')
  assert.equal(await lab('extra', 'cit'), 'Unavailable')
  assert.match(data.incomplete, /Check inputs/)
  await field('ox24', 45)
  assert.equal(await lab('extra', 'ox'), '↔')
  await field('flow', 0.2)
  await field('wt', 25)
  assert.equal(await lab('extra', 'vol'), '↓')
  await field('flow', 2)
  assert.equal(await lab('extra', 'vol'), '↑')
  await field('uph', 5.5)
  assert.match(await lab('extra', 'ph'), /5.5 ↓/)
  await field('uph', 6.5)
  assert.match(await lab('extra', 'ph'), /6.5 ↑/)
  await field('uc', 100)
  await field('uu', 70)
  assert.equal(await lab('extra', 'ua'), '↑')
  await field('uu', 50)
  assert.equal(await lab('extra', 'ua'), '↔')
  await field('ca24', 200)
  assert.match(await text('footer'), /24h ↑/)
  await act('tab:results', '#labs')
  assert.match(await text('#labs [data-unavailable="cit"]'), /Unavailable/)
  assert.equal(await lab('labs', 'ox'), '↔')
  assert.equal(await lab('labs', 'vol'), '↑')
  assert.equal(await lab('labs', 'ua'), '↔')
  assert.match(await text('#labs [data-lab="ox"]'), /Edited sample/)
  await choose('diseases', 'dent')
  await openInputs()
  await field('uph', 6.2)
  await p.getByText(/Optional local upper limits/).click()
  const limit = (k, value) => p.locator('[data-limit="2.' + k + '"]').fill(String(value))
  await limit('lmw', 250)
  assert.match(await info('lmw'), /200×.*Above/)
  await limit('thf', 2)
  assert.match(await info('thf'), /Below/)
  await field('thf', 80)
  assert.match(await info('thf'), /Above/)
  data.local = [await info('thf'), await info('lmw')]
  await field('uph', 5)
  assert.match(await info('lmw'), /Acid urine/)
  await p.selectOption('#age', '0')
  assert.match(await info('pcr'), /Neonatal/)
  assert.doesNotMatch(await info('thf'), /local upper limit/)
  await p.selectOption('#age', '2')
  await choose('diseases', 'b5')
  assert.equal(await p.locator('.chan[data-target=nk].highlight').count(), 0)
  await p.selectOption('#age', '0')
  assert.match(await p.locator('.chan[data-target=nk]').getAttribute('aria-label'), /downstream/)
  await act('step:1', '#case')
  assert.match(await p.locator('.chan[data-target=ncc]').first().getAttribute('aria-label'), /downstream/)
  await p.selectOption('#age', '2')
  assert.equal(await p.locator('.chan[data-target=ncc].highlight').count(), 0)
  for (const id of ['sle', 'rejection']) {
    await choose('states', id)
    assert.equal(await lab('labs', 'k'), '↑')
    assert.equal(await lab('labs', 'ph'), '↑')
    await act('diseases', '#trail')
    await act('states', '#drawer')
    await p.locator('#list [data-id=ckd1]').click()
    assert.deepEqual(await ev(() => S.ids), [id, 'ckd1'])
  }
  await act('reset')
  await act('compare')
  for (let i = 0; i < 3; i++) {
    await act('system:' + i, 'footer')
    await checkSystem(i)
    await checkControls()
    assert.match(await text('#extra'), /Bartter/)
    assert.match(await text('#extra'), /Gitelman/)
    await act('system:' + i, 'footer')
    await checkSystem()
    assert(await p.locator('#labs').isVisible())
  }
  await act('reset')
  await act('stones', '#rail')
  await act('reverse:0', '#drawer')
  for (let i = 0; i < 3; i++) {
    await act('system:' + i, 'footer')
    assert.equal(await p.locator('#extra:visible,#labs:visible').count(), 0)
    assert.equal(await ev(() => parts(0).length), 0)
    assert.match(await text('#case'), /alternative causes/)
  }
  await p.locator('#case [data-a="jump:b1"]').click()
  assert.equal(await lab('labs', 'k'), '↓')
  assert.equal(await ev(() => S.reverse), null)
  assert.match(await text('footer'), /Nephrocalcinosis/)
  await checkControls()
  data.development = await ev(() => {
    let count = 0
    const problems = []
    for (const phase of stageOrder)
      for (const pre of phases[phase][0] === 0 ? [true, false] : [false]) {
        const ctx = { phase, age: phases[phase][0], pre, toddler: ['year', 'two'].includes(phase) }
        for (const [id, l] of Object.entries(LESIONS)) {
          const c = { ...ctx, ids: [id], overrides: {} }
          const r = phenotype(l, c)
          const x = stoneRisk(r, [l], false, c),
            y = caseRisk([l], r, c)
          if (x.title !== y.title) problems.push([id, phase, x.title, y.title])
          for (const k of ['uca', 'ox', 'cit', 'ua', 'vol', 'ph', 'ca', 'p', 'ald', 'ren']) {
            const v = y.readings.short[k]
            if (!v || /NaN|undefined|—|^Unavailable|Infinity/.test(v)) problems.push([id, phase, k, v])
          }
          count++
        }
      }
    return { count, problems }
  })
  save('systems.json', data)
  assert.equal(data.development.count, 4032)
  assert.deepEqual(data.development.problems, [])
  console.log(
    'System edits, lab tabs, local reference limits, maps, targets, filters and comparison passed. Developmental checks',
    data.development.count,
  )
})
