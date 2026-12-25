const { chromium } = require('playwright')
const fs = require('node:fs'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url')
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || undefined,
    args: ['--no-sandbox'],
  })
  try {
    const page = await browser.newPage({ offline: true })
    await page.goto(pathToFileURL(path.resolve(process.argv[2] || './nephron_simulator.html')).href)
    const out = []
    for (const age of [0, 1, 2, 3]) {
      const result = await page.evaluate((age) => {
        const keys = Object.keys(LESIONS)
        // Each pair includes a drug or whole-body state. Ignore presentations of
        // one medication and stages of one CKD course that replace each other.
        const layerable = keys.filter((k) => ['drug', 'state'].includes(LESIONS[k].kind))
        const bands = {
          na: [135, 145],
          k: [3.5, [6, 5.5, 5, 5][age]],
          cl: [98, 107],
          bic: age < 2 ? [18, 24] : [22, 26],
          sosm: [275, 295],
          p: [
            [4.65, 7.43],
            [4.65, 7.43],
            [3.7, 6.2],
            [2.17, 4.65],
          ][age],
          ca: age === 0 ? [8, 11] : [8.8, 10.6],
          mg: [1.7, 2.4],
          alb: [3.5, 5],
        }
        if (age !== 0) {
          bands.glu = [70, 99]
          bands.cr = [null, [0.2, 0.4], [0.3, 0.7], [0.5, 1]][age]
        }
        if ([1, 2].includes(age)) bands.ur = [2, 5.5]
        const failures = [],
          counts = { pairs: 0, readings: 0, affected: 0, reversed: 0 }
        for (const a of keys)
          for (const b of layerable) {
            if (layerable.includes(a) && a >= b) continue
            if (a.startsWith('ckd') && b.startsWith('ckd')) continue
            if (
              LESIONS[a].kind === 'drug' &&
              LESIONS[b].kind === 'drug' &&
              agentOf(LESIONS[a]) === agentOf(LESIONS[b])
            )
              continue
            const ctx = { age, ids: [a, b], overrides: {} }
            const { r } = interactions(
              ctx.ids.map((z) => LESIONS[z]),
              ctx,
            )
            const v = sample(r, ctx),
              display = readout(r, ctx).labs
            let bad = false
            counts.pairs++
            for (const [key, [lo, hi]] of Object.entries(bands)) {
              const sign = display[key]?.[0]
              if (!['+', '-', '0'].includes(sign)) continue
              const measured = v[{ bic: 'h', sosm: 'po' }[key] || key]
              const implied = measured < lo ? '-' : measured > hi ? '+' : '0'
              counts.readings++
              if (sign !== implied) {
                const reversed = sign !== '0' && implied !== '0'
                if (reversed) counts.reversed++
                bad = true
                const labels = { '+': 'High', '-': 'Low', 0: 'Within range' }
                failures.push({
                  age: ['Neonate', 'Infant', 'Child', 'Adolescent'][age],
                  case1: a,
                  name1: LESIONS[a].name,
                  case2: b,
                  name2: LESIONS[b].name,
                  lab: key,
                  reported: labels[sign],
                  value: measured,
                  lower: lo,
                  upper: hi,
                  implied: labels[implied],
                  reversed,
                })
              }
            }
            if (bad) counts.affected++
          }
        return { failures, counts }
      }, age)
      console.log(age, result.counts, result.failures.length)
      out.push(result)
    }
    fs.writeFileSync('paired_ages.json', JSON.stringify(out))
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
