const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || undefined,
    args: ['--no-sandbox', '--no-first-run'],
  })
  try {
    const errors = []
    const p = await browser.newPage({
      offline: true,
      viewport: { width: 1280, height: 800 },
      reducedMotion: 'reduce',
    })
    console.log('Offline', process.env.TEST_BROWSER || 'Chromium', browser.version())
    p.setDefaultTimeout(9000)
    p.on('pageerror', (e) => errors.push(e.stack))
    p.on('request', (r) => {
      if (!r.url().startsWith('file:')) errors.push(r.url())
    })
    await p.goto(
      require('node:url').pathToFileURL(
        require('node:path').resolve(process.argv[2] || './nephron_simulator.html'),
      ).href,
    )
    const ev = (fn, arg) => p.evaluate(fn, arg),
      el = (s) => p.locator(s).first(),
      act = (a, sc = '') => el(sc + ' [data-a="' + a + '"]:visible').click()
    const open = async (id) =>
      ev((id) => {
        reset()
        select(id)
      }, id)
    const lab = (k) => el('#labs [data-lab="' + k + '"] b').textContent()
    const stage = async (k) => el('#case [data-phase]').selectOption(k)
    const read = (s) => el(s).innerText()
    const trial = async (id, key) => {
      await open(id)
      await act('tab:tests')
      await act('trial:' + key)
      return read('.response')
    }
    const edit = async (k, value) => {
      const a = el('#labs [data-field="' + k + '"]:visible')
      await a.fill(String(value))
    }
    await open('b2')
    await p.selectOption('#age', '0')
    assert.equal(await lab('k'), '↑')
    await stage('late')
    assert.equal(await lab('k'), '↓')
    assert.match(await read('#case'), /later hypokalemic/)
    await p.selectOption('#age', '1')
    await open('b5')
    await stage('six')
    assert.equal(await lab('k'), '↓')
    await p.selectOption('#age', '2')
    await stage('year')
    assert.equal(await lab('k'), '↔')
    await open('pha1a')
    assert.equal(await lab('k'), '↑')
    await stage('two')
    assert.equal(await lab('k'), '↔')
    await open('git')
    for (const [key, limit] of [
      ['year', 0.56],
      ['two', 0.56],
      ['preschool', 0.5],
      ['early', 0.41],
      ['junior', 0.3],
      ['2', 0.22],
    ]) {
      await stage(key)
      assert.equal(await lab('k'), key === '2' ? '↓' : '↔')
      assert.equal(await ev(() => caLimit()), limit)
    }
    console.log('Stage selection, ROMK, MAGED2, PHA1A, Gitelman and calcium limits pass')
    await open('gent')
    const days = async (n) => {
      await p.fill('#days', String(n))
      await p.press('#days', 'Enter')
      await ev(() => document.getElementById('days').blur())
    }
    await days(2)
    assert.equal(await lab('cr'), '↔')
    assert.equal(await p.locator('#labs [data-lab=k]').count(), 0)
    await p.reload()
    assert.equal(await lab('cr'), '↔')
    await days(6)
    assert.equal(await lab('cr'), '↑')
    assert.equal(await lab('k'), '↓')
    await days(1)
    await act('usual')
    assert.equal(await lab('cr'), '↑')
    await open('contrast')
    await days(1)
    assert.equal(await lab('cr'), '↔')
    await days(2)
    assert.equal(await lab('cr'), '↑')
    await days(10)
    assert.equal(await lab('cr'), '↔')
    await open('cni')
    await days(95)
    assert.equal(await lab('cr'), '↑↑')
    assert.match(await read('#case'), /fibrosis/)
    console.log('Time-dependent injuries and reload pass')
    assert.match(await trial('cdi', 'ddavp'), /central DI/)
    assert.match(await trial('ndi', 'ddavp'), /0% rise/)
    assert.match(await trial('siadh', 'saline'), /125/)
    await act('uratefollow')
    await act('correct')
    assert.match(await read('#idx-feur'), /7 %/)
    assert.match(await trial('csw', 'saline'), /129/)
    await act('uratefollow')
    await act('correct')
    assert.match(await read('#idx-feur'), /16 %/)
    assert.match(await trial('drta', 'ff'), /distal defect/)
    assert.match(await trial('gi', 'ff'), /hypovolemic/)
    assert.match(await trial('drta', 'short'), /Avoid further acid loading/)
    assert.match(await trial('drta', 'long'), /prolonged/)
    assert.match(await trial('git', 'thz'), /against/)
    assert.match(await trial('idioca', 'long'), /intact response/)
    console.log('Challenge examples, exclusions and FE-urate follow-up pass')
    await open('git')
    await act('tab:indices')
    await p
      .locator('#labs details')
      .filter({ hasText: 'Edit all sample values' })
      .first()
      .locator('summary')
      .click()
    const risk = () =>
      ev(() => {
        const x = riskFor(0)
        return [x.title, x.relative?.high, x.reason]
      })
    assert.equal((await risk())[0], 'No specific pattern')
    await edit('cit', 1)
    assert.match((await risk())[0], /Calcium oxalate/)
    await edit('uph', 7)
    assert.match((await risk())[0], /Calcium phosphate/)
    await edit('cit', 0)
    assert.equal((await risk())[0], 'No specific pattern')
    assert.match(await read('#idx-cacit'), /Unavailable/)
    await edit('cit', 50)
    await edit('uca', 1)
    await edit('ca24', 120)
    assert((await risk())[2].some((x) => x.includes('disagree')))
    await el('[data-klimit]').fill('10')
    assert.match(
      await ev(() => document.querySelector('#idx-kcr').nextElementSibling.textContent),
      /Above the entered/,
    )
    console.log('Live calcium, citrate, pH, K and discordant collections pass')
    await open('neph')
    await act('tab:indices')
    await p
      .locator('#labs details')
      .filter({ hasText: 'Edit all sample values' })
      .first()
      .locator('summary')
      .click()
    for (const [k, a] of Object.entries({ alb: 2, na: 140, cl: 115, h: 14 })) await edit(k, a)
    await act('tab:results')
    assert.match(await lab('ag'), /corrected 16/)
    assert.match(await lab('acid'), /high gap/)
    const stacks = await ev(() => {
      const errors = []
      let count = 0
      for (const pair of [
        'liddle spir',
        'liddle amil',
        'geller spir',
        'b1 loop',
        'b1 nsaid',
        'drta top',
        'hypok gent',
        'dehyd nsaid',
        'git thz',
        'gordon thz',
        'xlh buro',
        'xlh vitd',
        'ndi thz',
        'lith amil',
        'cdi ndi',
        'ndi feeds',
        'ndi dehyd',
        'loop nsaid ace',
        'git ckd4',
        'cni thz',
        'b2 nsaid',
      ]) {
        const ids = pair.split(' ')
        reset()
        select(ids[0])
        for (const id of ids.slice(1)) select(id, '', '', 'add')
        const seq = chainFor(parts(0)),
          individual = parts(0).flatMap((l) => mechanism(l)).length
        if (seq.length === individual && !['loop nsaid ace'].includes(pair)) errors.push(pair + ' no steps')
        for (let n = individual; n < seq.length; n++) {
          step(n)
          if (
            S.seg !== seq[n][0] ||
            !$('#case .step.current')?.textContent.includes(seq[n][1]) ||
            !$('.notes .call.current')?.textContent.includes(seq[n][1])
          )
            errors.push(pair + ' step ' + n)
          count++
        }
      }
      return { count, errors }
    })
    console.log('Edited gap and stack steps', stacks)
    assert.deepEqual(stacks.errors, [])
    await act('quiz')
    await act('hard')
    assert.equal(await p.locator('#quiz [data-lab]').count(), 3)
    await act('libraryq')
    await act('answer:1')
    await act('next', '#trail')
    await act('indexq')
    await act('answer:0')
    await act('mapq')
    const quizChecks = await ev(() => {
      const failures = [],
        test = (ok, msg) => {
          if (!ok) failures.push(msg)
        }
      let fields = 0,
        samples = 0,
        checks = 0
      for (const phase of stageOrder) {
        const ctx = {
          age: phases[phase][0],
          phase,
          toddler: ['two', 'year'].includes(phase),
          ids: [],
          overrides: {},
        }
        for (const id of deckIds) {
          const c = teachingContext(id, ctx),
            l = LESIONS[id],
            r = phenotype(l, c)
          const seq = mechanism(l, c)
          const view = readout(r, c)
          const { missing, values } = assess(r, c)
          test(
            !missing.length &&
              Object.values(values).every(Number.isFinite) &&
              seq.length >= 3 &&
              seq.every(([s]) => SEG[s]) &&
              !!view.labs.acid,
            id + '@' + phase,
          )
          samples++
          if (!qPool[id] || quietPhase(l, c)) continue
          const v = quizValues(id, true, c)
          test(
            Object.keys(v).length === 3 &&
              Object.keys(v).every((k) => ['Blood', 'Urine'].includes(section(k))),
            id + ' quiz values',
          )
          fields++
        }
      }
      for (const [id, choices, ok] of [
        ['b1', 'voltage', false],
        ['b1', 'romk', true],
        ['gordon', 'wnk1', true],
        ['drta', 'a4', true],
        ['git', 'v2', false],
        ['gordon', 'ncc', false],
        ['b4b', 'clkb', true],
      ]) {
        Object.assign(Q, { id, index: false, library: false, hard: true, done: false, match: '' })
        question(true)
        answer(choices)
        test(ok === Q.correct, id + ' picked ' + choices)
        if (!Q.correct) test($('#quiz').textContent.includes('Your choice'), id + ' missing feedback')
      }
      Object.assign(Q, { index: false, library: true, decks: {}, hard: false })
      const ids = new Set()
      for (let i = 0; i < deckIds.length; i++) {
        quiz()
        ids.add(Q.id)
        test(
          Q.answers.length === 3 &&
            new Set(Q.answers.map((k) => libraryAnswer(k, Q.id))).size === 3 &&
            Q.answers.includes(Q.id),
          Q.id + ' answer options',
        )
        const index = Q.answers.indexOf(Q.id)
        answer(i % 2 ? index : (index + 1) % 3)
        test(Q.correct === !!(i % 2), Q.id + ' grade')
        test($('#quiz').textContent.includes(LESIONS[Q.id].name), Q.id + ' case feedback')
        if (!Q.correct)
          test($('#quiz').textContent.includes(LESIONS[Q.choice].name), Q.id + ' missed reasoning')
        checks++
      }
      test(ids.size === deckIds.length, 'deck repeats')
      const items = new Set()
      Object.assign(Q, { index: true, library: false })
      for (let i = 0; i < problems.length; i++) {
        quiz()
        items.add(Q.problem[1])
        answer(Q.answers.indexOf(Q.problem[1]))
        test(Q.correct, 'index ' + i)
      }
      test(items.size === 30, 'index repeats ' + items.size)
      return { samples, fields, checks, index: items.size, failures: failures.slice(0, 9) }
    })
    console.log(quizChecks)
    assert.deepEqual(quizChecks.failures, [])
    assert.deepEqual(errors.slice(0, 4), [])
    console.log('No external requests or script errors')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
