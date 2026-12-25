const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || undefined,
    args: ['--no-sandbox'],
  })
  try {
    const p = await b.newPage({
      offline: true,
      viewport: { width: 1280, height: 820 },
      reducedMotion: 'reduce',
    })
    p.on('pageerror', (e) => console.error(e.stack))
    await p.goto(
      require('node:url').pathToFileURL(
        require('node:path').resolve(process.argv[2] || './nephron_simulator.html'),
      ).href,
    )
    const r = await p.evaluate(() => {
      const rows = Object.entries(LESIONS),
        diseases = rows.filter(([, l]) => l.kind === 'disease' || l.kind === 'stone')
      const added = rows.filter(([, l]) => l.kind === 'drug' || l.kind === 'state' || l.state)
      const ex = {},
        issues = {},
        samples = {},
        counters = {}
      function fail(name, desc) {
        issues[name] = (issues[name] || 0) + 1
        if (!samples[name]) samples[name] = desc
        let x = (ex[name] ??= {})
        let z = desc[1]
        x[z] = (x[z] || 0) + 1
      }
      let combos = 0
      for (const age of [0, 1, 2, 3])
        for (const [i, a] of added)
          for (const [j, b] of added) {
            if (
              i >= j ||
              (i.startsWith('ckd') && j.startsWith('ckd')) ||
              (a.kind === 'drug' && b.kind === 'drug' && agentOf(a) === agentOf(b))
            )
              continue
            const ctx = { age, ids: [i, j], overrides: {} },
              forward = interactions([a, b], ctx),
              back = interactions([b, a], ctx),
              r = forward.r
            if (JSON.stringify(forward) !== JSON.stringify(back)) fail('order', [i, j, age])
            const { v, values: x, invalid, missing } = assess(r, ctx)
            if (missing.length || !Object.values(x).every(Number.isFinite))
              fail('invalid input', [i, j, age, missing])
            if (v.lm / 10000 + v.al > v.pro || x.feu > 100 || x.feg > 100 || x.uog < 0 || x.trp < 0)
              fail('composition', [i, j, age])
            if (!invalid.uag && (v.un < 20 || v.uph > 6.5 || r.ket || j.startsWith('ckd')))
              fail('validity', [i, j, age])
            if (!invalid.fena && ((r.ff === '<1%' && x.fena >= 1) || (r.ff === '>2%' && x.fena <= 2)))
              fail('FENa', [i, j, age, x.fena])
            if (sign(r.una) && (v.un - 20) * sign(r.una) < 0) fail('sodium', [i, j, age, r.una, v.un])
            if (sign(r.ucl) && (v.ucl - 20) * sign(r.ucl) < 0) fail('chloride', [i, j, age, r.ucl, v.ucl])
            if (sign(r.osm) && (v.uo - v.po) * sign(r.osm) < 0)
              fail('tonicity', [i, j, age, r.osm, v.uo, v.po])
            if (
              sign(r.nh4) &&
              !invalid.uog &&
              ((sign(r.nh4) < 0 && x.uog >= 100) || (sign(r.nh4) > 0 && x.uog <= 150))
            )
              fail('ammonium', [i, j, age, r.nh4, x.uog])
            if (sign(r.uag) && !invalid.uag && sign(r.uag) * x.uag < 0) fail('UAG', [i, j, age])
            if (x.feb >= 15 && v.uph < 6.5) fail('bicarb', [i, j, age])
            if (v.uo > [600, 800, 1200, 1200][age]) fail('concentration', [i, j, age, v.uo])
            if (r.acid === 'Normal-gap acidosis' && (v.h >= 18 || v.na - v.cl - v.h > 12))
              fail('acid', [i, j, age, v.h, v.na - v.cl - v.h])
            if (r.acid === 'Alkalosis' && v.h <= 26) fail('alkalosis', [i, j, age])
            if (r.acid === 'High-gap acidosis' && (v.h >= 18 || v.na - v.cl - v.h <= 12))
              fail('gap', [i, j, age])
            combos++
          }
      return { combos, diseases: diseases.length, added: added.length, issues, samples, ex }
    })
    console.log(JSON.stringify(r, null, 2))
    assert.deepEqual(r.issues, {})
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
