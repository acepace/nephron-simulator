// Verify accessible markup. With a second HTML file, also compare rendered bounds.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { writeFileSync } = require('node:fs')
const capture = process.env.COMPARE_PIXELS === '1'
const images = {}
const { resolve } = require('node:path')
const { pathToFileURL } = require('node:url')

const sizes = [
  [1280, 800],
  [768, 1024],
  [360, 760],
  [568, 320],
  [320, 568],
  [1024, 768],
]
const scenes = {
  initial: () => reset(),
  library: () => drawer('diseases'),
  case: () => {
    reset()
    select('git')
  },
  results: () => {
    showLabs(true)
    refresh()
  },
  indices: () => {
    S.tab = 'indices'
    showLabs(true)
    refresh()
  },
  trial: () => {
    S.tab = 'tests'
    S.trial = 'saline'
    showLabs(true)
    refresh()
  },
  compare: () => compare('b1', 'git'),
  picker: () => pairPicker(),
  quiz: () => {
    document.querySelector('dialog').close()
    quiz(true)
  },
  study: () => help(),
  target: () => {
    document.querySelector('dialog').close()
    reset()
    select('fan')
  },
  dct: () => {
    reset()
    focusSeg('d1', false)
  },
  ccd: () => {
    reset()
    focusSeg('ccd', false)
  },
  system: () => {
    reset()
    system(2)
  },
  medication: () => {
    reset()
    select('gent')
    select('loop', '', '', 'add')
  },
  newborn: () => {
    reset()
    select('b2')
    setPhase('0')
  },
  late: () => {
    setPhase('late')
    S.tab = 'indices'
    showLabs(true)
    refresh()
  },
  folded: () => foldPanel(document.getElementById('labs'), true),
}

async function inspect(verify) {
  await document.fonts.ready
  document.activeElement.blur()
  for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
  const all = (selector) => Array.from(document.querySelectorAll(selector))
  const visible = (el) => el.getClientRects().length > 0
  const warnings = []
  const check = (valid, message, element) => {
    if (!valid) warnings.push([message, element?.outerHTML.slice(0, 100)])
  }
  if (verify) {
    check(all('h1').length === 1, 'expected one page heading')
    const ids = new Set()
    for (const e of all('[id]')) {
      check(!ids.has(e.id), 'reused id', e)
      ids.add(e.id)
    }
    for (const attr of ['aria-labelledby', 'aria-controls', 'for']) {
      for (const e of all('[' + attr + ']')) {
        for (const id of e.getAttribute(attr).split(/\s+/)) check(ids.has(id), 'unresolved ' + attr, e)
      }
    }
    for (const e of all('.card,#drawer,dialog').filter(visible)) {
      const title = document.getElementById(e.getAttribute('aria-labelledby'))
      check(title && e.contains(title) && title.textContent.trim(), 'missing panel title', e)
    }
    for (const e of all('select,input,button,summary,a[href],[role=button]')) check(!!e.id,'missing control id',e)
    for (const e of all('select, input, button, [role="button"]').filter(visible)) {
      const text = e.matches('button,[role="button"]') && e.textContent.trim()
      check(
        e.labels?.length || e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || text,
        'unnamed control',
        e,
      )
    }
    for (const e of all('button')) check(e.type === 'button', 'unintended submit button', e)
    for (const e of all('button[aria-pressed]'))
      check(
        e.getAttribute('aria-pressed') === String(e.classList.contains('on')),
        'inconsistent pressed state',
        e,
      )
    for (const group of all('.tabs').filter(visible)) {
      check(group.querySelectorAll('[aria-pressed="true"]').length === 1, 'missing active choice', group)
    }
    for (const e of all('[data-a="fold"]'))
      check(
        e.getAttribute('aria-expanded') === String(!e.closest('.card').classList.contains('fold')),
        'inconsistent fold state',
        e,
      )
    for (const e of all('table')) {
      check(e.getAttribute('aria-label'), 'missing table label', e)
      for (const th of e.querySelectorAll('th'))
        check(['col', 'rowgroup', 'row'].includes(th.scope), 'unspecified header scope', th)
    }
    for (const e of all('p:empty').filter(visible)) check(false, 'unexpected empty paragraph', e)
    for (const e of all('svg[style], select[style], .atlas text[style]'))
      check(false, 'inline static styles', e)
  }
  const bounds = {}
  const selectors = [
    'header',
    '.brand',
    '#prefs',
    'main',
    '.view',
    '.atlas',
    '.atlas text',
    '.chan .body',
    '.call',
    '#modes,.labTabs,.cellTabs',
    '#tools',
    '#rail',
    '#trail',
    '.panelHead',
    '.scroll',
    'dialog',
    'footer',
    'table',
    'tr',
    'input',
    '#segmentPicker',
    'select:not(#segmentPicker)',
    'button',
  ]
  for (const selector of selectors) {
    bounds[selector] = all(selector)
      .filter(visible)
      .map((el) => {
        const { x, y, width, height } = el.getBoundingClientRect()
        return [x, y, width, height].map((n) => Math.round(n * 64) / 64)
      })
  }
  return { warnings, bounds }
}

async function snapshot(browser, file, width, height, verify) {
  const p = await browser.newPage({
    viewport: { width, height },
    offline: true,
    hasTouch: width < 1100,
    reducedMotion: 'reduce',
  })
  const errors = []
  p.on('pageerror', (err) => errors.push(err.message))
  p.on('request', (r) => {
    if (!r.url().startsWith('file:')) errors.push(r.url())
  })
  try {
    await p.addInitScript(() => {
      let seed = 43
      Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    })
    await p.goto(pathToFileURL(resolve(file)).href)
    const data = {}
    for (const [scene, render] of Object.entries(scenes)) {
      await p.evaluate(render)
      const { warnings, bounds } = await p.evaluate(inspect, verify)
      assert.deepEqual(warnings, [], scene + ' at ' + width + 'px ' + JSON.stringify(warnings.slice(0, 5)))
      if (capture) {
        const png = await p.screenshot({ animations: 'disabled', caret: 'hide' })
        const key = [width, height, scene].join('-')
        const hash = createHash('sha256').update(png).digest('hex')
        if (verify) images[key] = hash
        else assert.equal(hash, images[key], 'Rendered image changed at ' + key)
      }
      data[scene] = bounds
    }
    assert.deepEqual(errors, [])
    return data
  } finally {
    await p.close()
  }
}

async function main() {
  const browser = await chromium.launch({
    args: ['--no-sandbox', ...(capture ? ['--disable-partial-raster'] : [])],
    executablePath: process.env.BROWSER_PATH || undefined,
  })
  const [file = './nephron_simulator.html', previous] = process.argv.slice(2)
  let checked = 0,
    count = 0
  try {
    for (const [w, h] of sizes) {
      const current = await snapshot(browser, file, w, h, true)
      const original = previous && (await snapshot(browser, previous, w, h, false))
      for (const [scene, regions] of Object.entries(current)) {
        for (const [name, rectangles] of Object.entries(regions)) {
          if (original) assert.deepEqual(rectangles, original[scene][name], [scene, w, h, name].join(' '))
          count += rectangles.length
        }
        checked++
      }
      console.log(w + 'x' + h, Object.keys(current).length, 'states passed')
    }
    if (capture) {
      writeFileSync('visual.json', JSON.stringify(images, null, 2))
      console.log(Object.keys(images).length, previous ? 'identical PNG files' : 'rendered PNG hashes recorded')
    }
    console.log(
      checked,
      'states',
      count,
      previous ? 'bounds matched at 1/64 CSS pixel precision' : 'element bounds recorded',
    )
  } finally {
    await browser.close()
  }
}
main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
