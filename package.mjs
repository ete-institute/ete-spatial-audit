// node package.mjs: builds ../ETE-Spatial-Audit.html (one file, works offline) and ../ETE-Spatial-Web.zip
import {readFileSync, writeFileSync, rmSync} from 'node:fs'
import {resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import {Script} from 'node:vm'
import assert from 'node:assert/strict'
const read = name => readFileSync('./dist/' + name, 'utf8')
const SCRIPTS = ['vendor/three.min.js', 'audit-core.js', 'basemaps.js', 'studio.js', 'intent.js']
let app = read('index.html').replace('<link rel="stylesheet" href="app.css">', () => '<style>' + read('app.css') + '</style>')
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
