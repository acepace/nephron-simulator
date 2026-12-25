const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
const sizes = [
  [320, 568],
  [360, 740],
  [375, 667],
  [390, 844],
  [430, 932],
  [530, 320],
  [568, 320],
  [667, 375],
  [740, 360],
  [768, 1024],
  [844, 390],
  [900, 720],
  [1024, 768],
  [1101, 700],
  [1280, 720],
  [1440, 900],
  [1920, 1080],
]
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || undefined,
    args: ['--no-sandbox'],
  })
  try {
    const p = await b.newPage({ offline: true, reducedMotion: 'reduce', hasTouch: true })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.stack))
    await p.goto(
      require('node:url').pathToFileURL(
        require('node:path').resolve(process.argv[2] || './nephron_simulator.html'),
      ).href,
    )
    let total = 0,
      all = 0
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height })
      await p.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      )
      const res = await p.evaluate(() => {
        let bad = new Set(),
          cs = 0,
          hits = new Set(),
          n = 0
        function check(stage) {
          cs++
          if (
            document.documentElement.scrollWidth > innerWidth ||
            document.documentElement.scrollHeight > innerHeight
          )
            bad.add('root:' + stage)
          for (let e of $$(
            'header, #prefs, #modes,#rail,#trail,.panelHead,.search,.card,.scroll,.cellTabs,footer,.age,.mobileSelect, #tools',
          )) {
            if (!e.offsetWidth) continue
            const name = e.id || e.className || e.tagName
            let r = e.getBoundingClientRect()
            if (e.scrollWidth > e.clientWidth + 2)
              bad.add('overflow ' + name + ' ' + (e.scrollWidth - e.clientWidth) + ' ' + stage)
            if (r.left < -1 || r.top < -1 || r.bottom > innerHeight + 1 || r.right > innerWidth + 1)
              bad.add('out ' + name + ' ' + stage)
          }
          for (let tab of $$('.cellTabs:not([hidden]) button'))
            if (tab.scrollWidth > tab.clientWidth + 1) bad.add('tab overflow ' + stage)
        }
        function inspect(k, count = false) {
          for (let view of $$('.view')) {
            const boxes = []
            for (let chan of view.querySelectorAll('.detail .chan')) {
              let el = chan.querySelector('.body'),
                r = el?.getBoundingClientRect()
              if (!r || !r.width) continue
              if (count) hits.add(chan.id)
              let test = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
              if (test?.closest('.chan') !== chan) {
                bad.add('obscured ' + k + ' ' + chan.id + ' ' + test?.tagName)
                n++
              }
              for (let o of boxes) {
                if (
                  Math.min(r.right, o.right) > Math.max(r.left, o.left) + 1 &&
                  Math.min(r.bottom, o.bottom) > Math.max(r.top, o.top) + 1
                )
                  bad.add('clash ' + k + ' ' + chan.id)
              }
              boxes.push(r)
            }
          }
        }
        reset()
        $('#age').value = '0'
        setAge()
        check('home')
        drawer('diseases')
        check('library')
        drawer('')
        for (let k of Object.keys(SEG)) {
          focusSeg(k, false)
          check('cells')
          inspect(k, true)
          for (let btn of $$('.cellTabs:not([hidden]) button:not(.on)')) {
            action('cell', btn.dataset.a.split(':')[1])
            inspect(k, true)
          }
        }
        for (let id of ['git', 'drta', 'b1', 'fan', 'siadh', 'cis', 'b2']) {
          select(id)
          check('case')
          inspect(id)
          if (!$('.detail .hit,.detail .gain,.detail .highlight')) bad.add('missing ' + id)
          showLabs(true)
          S.tab = 'indices'
          showLabs()
          refresh()
          check('indices')
          inspect(id + ' labs')
          fit(false)
          check('overview')
        }
        compare('siadh', 'csw')
        check('compare')
        for (let k of ['d1', 'ccd', 'p1', 'tal']) {
          focusSeg(k, false)
          check('compared')
          inspect('vs ' + k)
          if (
            JSON.stringify($$('.view')[0].querySelector('.cellTabs').innerText) !==
            JSON.stringify($$('.view')[1].querySelector('.cellTabs').innerText)
          )
            bad.add('uneven tabs')
        }
        quiz(true)
        check('quiz')
        focusSeg('ccd', false)
        inspect('quiz')
        check('quiz cell')
        action('hard')
        check('hard')
        action('libraryq')
        check('all cases')
        action('answer', '1')
        check('quiz feedback')
        action('indexq')
        check('index')
        reset()
        select('b2')
        setPhase('late')
        check('late')
        setPhase('preschool')
        check('preschool')
        for (const [id, key] of [
          ['drta', 'ff'],
          ['drta', 'long'],
          ['cdi', 'ddavp'],
          ['csw', 'saline'],
          ['git', 'thz'],
        ]) {
          select(id)
          showLabs(true)
          S.tab = 'tests'
          S.trial = key
          showLabs()
          refresh()
          check('test ' + key)
        }
        reset()
        select('liddle')
        select('spir', '', '', 'add')
        check('layers')
        action('tab', 'indices')
        for (const e of $$('#labs details')) e.open = true
        check('expanded')
        reset()
        return { bad: [...bad], hits: hits.size, cs, n }
      })
      all += res.bad.length
      total += res.cs
      console.log(width + 'x' + height, res.hits, res.bad.length, res.bad.slice(0, 8))
    }
    console.log(total, 'states', all, 'issues', errors.length, 'errors', errors[0] || '')
    assert.equal(errors.length + all, 0)
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
