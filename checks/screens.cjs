const fs = require('fs'),
  { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || undefined,
    args: ['--no-sandbox'],
  })
  try {
    const p = await b.newPage({
      viewport: { width: 1366, height: 860 },
      offline: true,
      reducedMotion: 'reduce',
    })
    const errors = []
    p.on('request', (r) => {
      if (!r.url().startsWith('file:')) errors.push(r.url())
    })
    p.on('pageerror', (e) => errors.push(e.stack))
    await p.goto(
      require('node:url').pathToFileURL(
        require('node:path').resolve(process.argv[2] || './nephron_simulator.html'),
      ).href,
    )
    const ids = await p.evaluate(() => {
      const ids = {}
      for (let shelf of ['diseases', 'states', 'drugs', 'stones']) {
        document.querySelector('#rail [data-a=' + shelf + ']').click()
        for (let n of document.querySelectorAll('#list [data-id]')) ids[n.dataset.id] ??= shelf
      }
      return Object.entries(ids)
    })
    console.log('entries', ids.length)
    const out = fs.createWriteStream('screens.ndjson')
    for (let i = 0; i < ids.length; i += 8) {
      const set = await p.evaluate(
        (cases) => {
          const el = (s) => document.querySelector(s),
            els = (s) => Array.from(document.querySelectorAll(s)),
            push = (s) => {
              const dom = el(s)
              if (!dom) throw Error(s)
              dom.click()
            }
          const result = []
          for (const [id, shelf] of cases) {
            push('header [data-a=reset]')
            push('#rail [data-a=' + shelf + ']')
            push('#list [data-id="' + id + '"]')
            for (const age of [0, 1, 2, 3]) {
              el('#age').value = String(age)
              el('#age').dispatchEvent(new Event('change', { bubbles: true }))
              push('#labs [data-a="tab:results"]')
              const name = el('#case h2')?.textContent
              const labs = Object.fromEntries(
                els('#labs [data-lab],#labs [data-unavailable]').map((e) => [
                  e.dataset.lab || e.dataset.unavailable,
                  e.querySelector('b').textContent,
                ]),
              )
              const footer = el('footer').textContent
              push('#labs [data-a="tab:indices"]')
              const fields = Object.fromEntries(
                els('#labs [data-field]').map((e) => [e.dataset.field, e.valueAsNumber]),
              )
              const idx = Object.fromEntries(
                els('#labs .idx').map((e) => [e.id.slice(4), e.querySelector('summary b').textContent]),
              )
              result.push({ id, name, age, labs, idx, fields, footer })
            }
          }
          return result
        },
        ids.slice(i, i + 8),
      )
      for (const item of set) out.write(JSON.stringify(item) + '\n')
    }
    out.end()
    console.log('errors', errors.length, errors.slice(0, 3))
    if (errors.length) process.exitCode = 1
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
