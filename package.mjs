import {readFileSync, writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {Script} from 'node:vm'
import assert from 'node:assert/strict'
const read=name=>readFileSync('./dist/'+name,'utf8')
const mark='data:image/svg+xml;base64,'+Buffer.from(read('mark.svg')).toString('base64')
let app=read('index.html').replaceAll('mark.svg',mark)
  .replace('<link rel="stylesheet" href="app.css">',()=>'<style>'+read('app.css')+'</style>')
for(const n of ['sources','sites','camera','observations','field','disclosures','rules','intent','app']){
  const code=read(n+'.js')
  assert(!/<\/script/i.test(code))
  app=app.replace('<script src="'+n+'.js"></script>',()=>'<script>'+code+'</script>')
}
assert(!/<(script|link|img)[^>]+(href|src)="(?!data:)/i.test(app))
const scripts=Array.from(app.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1])
assert.equal(scripts.length,9)
new Script(scripts.join('\n'))
writeFileSync('../ETE-Spatial-Audit.html',app)
execFileSync('zip',['-q','-j','../ETE-Spatial-Web.zip','dist/index.html','dist/sources.js','dist/sites.js','dist/camera.js','dist/observations.js','dist/field.js','dist/disclosures.js','dist/rules.js','dist/intent.js','dist/app.js','dist/app.css','dist/mark.svg'])
