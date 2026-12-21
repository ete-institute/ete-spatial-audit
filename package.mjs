// node package.mjs: builds ../ETE-Spatial-Audit.html (one file, works offline) and ../ETE-Spatial-Web.zip
import {readFileSync, writeFileSync, rmSync} from 'node:fs'
import {resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import {Script} from 'node:vm'
import assert from 'node:assert/strict'
const read = name => readFileSync('./dist/' + name, 'utf8')
const SCRIPTS = ['vendor/three.min.js', 'audit-core.js', 'basemaps.js', 'assembly.js', 'tensor-shell.js', 'layers-framework.js', 'relief.js', 'port-node.js', 'intent.js', 'engine.js', 'studio.js']
let app = read('studio.html').replace('<link rel="stylesheet" href="app.css">', () => '<style>' + read('app.css') + '</style>')
for (const n of SCRIPTS){
  const code = read(n)
  assert(!/<\/script/i.test(code), n + ' contains </script')
  const tag = '<script src="' + n + '"></script>'
  assert(app.includes(tag), 'index.html does not load ' + n)
  app = app.replace(tag, () => '<script>' + code + '</script>')
}
assert(!/<(script|link|img)[^>]+(href|src)="(?!data:|#)/i.test(app), 'an external file is still referenced')
const scripts = Array.from(app.matchAll(/<script>([\s\S]*?)<\/script>/g), m => m[1])
assert.equal(scripts.length, SCRIPTS.length)
new Script(scripts.join('\n'))
writeFileSync('../ETE-Spatial-Audit.html', app)
rmSync('../ETE-Spatial-Web.zip', {force: true})
execFileSync('zip', ['-q', '-r', resolve('../ETE-Spatial-Web.zip'), '.', '-x', '.nojekyll'], {cwd: 'dist'})
console.log('built ../ETE-Spatial-Audit.html (' + (app.length / 1024).toFixed(0) + ' KB) and ../ETE-Spatial-Web.zip')

// Stage the static audit alongside the existing homepage. No domain or publishing changes.
if (process.argv.includes('--site')) {
  const {copyFileSync, mkdirSync} = await import('node:fs')
  const target = resolve('../etespatial/audit')
  const home = readFileSync('../etespatial/index.html', 'utf8')
  assert(home.includes('href="audit/index.html#rogue"'), 'Missing audit link in site homepage')
  mkdirSync(resolve(target, 'vendor'), {recursive:true}); mkdirSync(resolve(target, 'samples'), {recursive:true})
  for (const name of ['index.html','studio.html','app.css','console.css','console.js','agent-run.html','agent-run.js','samples/noca-events-synthetic.js',...SCRIPTS,'vendor/three.LICENSE']) {
    const file = resolve(target, name)
    copyFileSync(resolve('dist', name), file)
    assert.equal(readFileSync(file, 'utf8'), read(name))
  }
  const {minePreview} = await import('./tools/hero.mjs')
  const preview=await minePreview()
  writeFileSync(resolve(target,'mine.js'), 'const ETE_MINE = '+JSON.stringify(preview)+'\n')
  console.log('Checked the static copy in etespatial/audit/')
}
