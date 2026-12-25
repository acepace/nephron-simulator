// Compare the generated teaching material, not just the visible part of a panel.
// The browser is offline. Each digest covers one complete set of case outputs.
const { chromium } = require('playwright')
const { resolve } = require('node:path')
const { pathToFileURL } = require('node:url')
const { writeFileSync, readFileSync } = require('node:fs')
const assert = require('node:assert/strict')

async function collect(file) {
  const browser = await chromium.launch({ args: ['--no-sandbox'] })
  try {
    const page = await browser.newPage({ offline: true, reducedMotion: 'reduce' })
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    await page.goto(pathToFileURL(resolve(file)).href)
    const out = await page.evaluate(async () => {
      const encode = new TextEncoder()
      const digest = async (data) => {
        const bytes = await crypto.subtle.digest('SHA-256', encode.encode(JSON.stringify(data)))
        return Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, '0')).join('')
      }
      const records = {}
      const contexts = stageOrder.flatMap((phase) => {
        const age = phases[phase][0]
        const profile = { age, phase, pre: false, toddler: ['year', 'two'].includes(phase) }
        return age === 0 ? [profile, { ...profile, pre: true }] : [profile]
      })
      const evaluate = async (id, ctx, overrides = {}) => {
        Object.assign(S, freshCase(), ctx, { ids: [id], overrides })
        const lesion = LESIONS[id]
        const r = results([lesion]),
          data = assess(r)
        const { labs, limits } = readout(r)
        const formulas = calc(r, data)
        const names = Array.from(formulas.matchAll(/id="idx-([^"]+)"/g), (m) => m[1])
        if (names.length !== 30 || new Set(names).size !== 30) throw Error('Index coverage ' + id)
        return digest([
          r,
          data.v,
          data.invalid,
          labs,
          limits,
          labTable(labs, true, limits),
          mechanism(lesion),
          formulas,
        ])
      }
      for (const ctx of contexts) {
        for (const id of Object.keys(LESIONS))
          records[(ctx.pre ? 'preterm-' : '') + ctx.phase + '/' + id] = await evaluate(id, ctx)
      }
      const child = { age: 2, phase: '2', pre: false, toddler: false }
      for (const id of ['fan', 'git', 'siadh', 'drta']) {
        for (const field of Object.keys(fields)) {
          for (const value of [null, 0, 1.25])
            records['edit/' + id + '/' + field + '/' + value] = await evaluate(id, child, {
              [field]: value,
            })
        }
      }
      return records
    })
    assert.deepEqual(errors, [])
    return out
  } finally {
    await browser.close()
  }
}
async function run() {
  const [html, reference] = process.argv.slice(2)
  const records = await collect(html || 'nephron_simulator.html')
  const count = Object.keys(records).length
  const edits = Object.keys(records).filter((k) => k.startsWith('edit/')).length
  assert.equal(count - edits, 4032)
  if (reference) {
    const old = JSON.parse(readFileSync(reference, 'utf8'))
    const changed = Array.from(new Set([...Object.keys(old), ...Object.keys(records)])).filter(
      (k) => old[k] !== records[k],
    )
    console.log('changed', changed.length, changed.slice(0, 10))
    assert.equal(changed.length, 0)
  }
  writeFileSync('specimens.json', JSON.stringify(records, null, 2))
  console.log('developmental specimens', count - edits, 'field edits', edits, 'index rows', count * 30)
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
