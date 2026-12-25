const { chromium } = require('playwright'),
  { pathToFileURL } = require('node:url'),
  { resolve } = require('node:path'),
  fs = require('node:fs')
const simulator = pathToFileURL(resolve(process.argv[2] || 'nephron_simulator.html')).href
module.exports = async function run(f) {
  const b = await chromium.launch({
    executablePath: process.env.BROWSER_PATH || undefined,
    args: ['--no-sandbox'],
  })
  const p = await b.newPage({
    offline: true,
    reducedMotion: 'reduce',
    viewport: { width: 1280, height: 800 },
  })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('request', (req) => {
    if (!req.url().startsWith('file:')) errors.push(req.url())
  })
  p.setDefaultTimeout(4500)
  const ev = (fn, arg) => p.evaluate(fn, arg),
    act = (name, area = '') =>
      p
        .locator(area + ' [data-a="' + name + '"]:visible')
        .first()
        .click()
  const save = (file, object) => fs.writeFileSync(file, JSON.stringify(object, null, 2))
  try {
    await p.goto(simulator)
    await f({ p, ev, act, save, errors })
    if (errors.length) throw Error(JSON.stringify(errors.slice(0, 6)))
    console.log('Offline', b.version(), 'page errors', errors.length)
  } catch (e) {
    console.error(e, errors)
    process.exitCode = 1
  } finally {
    await b.close()
  }
}
