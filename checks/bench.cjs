const { chromium } = require('playwright'),
  path = require('path'),
  fs = require('fs'),
  { pathToFileURL } = require('url')
const file = process.argv[2] || './nephron_simulator.html',
  side = process.argv[3] || 'live'
;(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] })
  try {
    const p = await b.newPage({
      viewport: { width: 1280, height: 800 },
      offline: true,
      reducedMotion: 'reduce',
    })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.stack))
    await p.goto(pathToFileURL(path.resolve(file)).href)
    let metrics = await p.evaluate(() => {
      function measure(label, n, fn) {
        let times = []
        for (let i = 0; i < n + 5; i++) {
          const start = performance.now()
          fn(i)
          document.body.offsetHeight
          if (i >= 5) times.push(performance.now() - start)
        }
        times.sort((a, b) => a - b)
        return [
          label,
          {
            median: times[n >> 1].toFixed(2),
            p90: times[Math.floor(n * 0.9)].toFixed(2),
            total: times.reduce((a, b) => a + b, 0).toFixed(2),
          },
        ]
      }
      const out = []
      out.push(
        measure('open or switch case', 28, (i) => select(['git', 'b1', 'drta', 'dent', 'ndi'][i % 5])),
      )
      out.push(measure('reset', 18, () => reset()))
      drawer('diseases')
      out.push(
        measure('library search', 30, (i) => {
          $('#search').value = ['b', 'bart', 'ging', 'cal', 'na', ''][i % 6]
          list()
        }),
      )
      select('git')
      S.tab = 'indices'
      showLabs()
      out.push(
        measure('indices edit', 40, (i) => {
          S.overrides.un = 10 + i
          updateCalc()
        }),
      )
      out.push(
        measure('zoom or pan detail', 80, (i) => {
          camera.x += i % 2 ? 1 : -1
          draw()
        }),
      )
      fit(false)
      out.push(
        measure('pan overview + notes', 80, (i) => {
          camera.x += i % 2 ? 1 : -1
          draw()
        }),
      )
      reset()
      return Object.fromEntries(out)
    })
    console.log(side, JSON.stringify(metrics), errors.slice(0, 2))
    fs.writeFileSync(side + '-bench.json', JSON.stringify(metrics, null, 2))
  } finally {
    await b.close()
  }
})()
