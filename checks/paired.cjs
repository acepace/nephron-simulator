// Optional timing comparison. Use the same Chromium process and alternate order.
const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const { resolve } = require('node:path')
const assert = require('node:assert/strict')

async function main() {
  const files = process.argv.slice(2)
  assert.equal(files.length, 2, 'Supply the two simulator files in chronological order')
  const browser = await chromium.launch({ args: ['--no-sandbox'] })
  const errors = []
  try {
    const pages = []
    for (const file of files) {
      const p = await browser.newPage({
        viewport: { width: 1280, height: 800 },
        offline: true,
        reducedMotion: 'reduce',
      })
      p.on('pageerror', (err) => errors.push(err.message))
      await p.goto(pathToFileURL(resolve(file)).href)
      pages.push(p)
    }
    for (let pair = 0; pair < 13; pair++) {
      const row = {}
      for (const i of pair % 2 ? [1, 0] : [0, 1]) {
        await pages[i].bringToFront()
        row[i ? 'revised' : 'previous'] = await pages[i].evaluate(async () => {
          reset()
          await new Promise(requestAnimationFrame)
          function median(count, fn) {
            const times = []
            for (let j = 0; j < count + 5; j++) {
              const t = performance.now()
              fn(j)
              document.body.offsetHeight
              if (j >= 5) times.push(performance.now() - t)
            }
            times.sort((a, b) => a - b)
            return +times[count >> 1].toFixed(2)
          }
          const ids = ['git', 'b1', 'drta', 'dent', 'ndi']
          const change = median(35, (j) => select(ids[j % ids.length]))
          const clear = median(25, () => reset())
          return { change, clear }
        })
      }
      if (pair) console.log(JSON.stringify({ pair, ...row }))
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
}
main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
