// Recompute the public mine checkpoints with the same functions as the studio.
// Only the check summaries, directional samples and eight example decisions are exported.
import {readFileSync} from 'node:fs'
import {createContext,runInContext} from 'node:vm'
import assert from 'node:assert/strict'
export async function minePreview(){
  const read=name=>readFileSync(new URL('../dist/'+name,import.meta.url),'utf8')
  const studio=read('studio.js')
  function part(start,end){
    const from=studio.indexOf(start),to=studio.indexOf(end,from+1)
    assert(from>=0&&to>from,start)
    return studio.slice(from,to)
  }
  const context=createContext({crypto,performance,TextEncoder,TextDecoder,console})
  const run=code=>runInContext(code,context)
  run(read('audit-core.js'))
  run(part('"use strict";','/* ───────────────────────── 3D coupling space'))
  run(part('function sigStatic()', 'function sigGrid('))
  run(part('function tensorProfile(', 'const assembled='))
  run(part('const fmtT =','\n'))
  run(read('intent.js'))
  return run(`(async()=>{
    S.site=prepare(MINE_GAP_SITE)
    S.run=runSite(S.site)
    S.packHash=await rulePackHash()
    await buildEvidence()
    const frames=[38,40,45,50,53,70].map(t=>{
      const st=ETE_INTENT.analyse(S.site.agents[0],t)
      const checks=st.checks.map(({name,id,status,needs,finding})=>({name,id,status,needs,finding}))
      return {t,checks,field:tensorProfile(st).map(n=>+n.toFixed(5))}
    })
    const decisions=[38,40,45,50,53,60,69,70].map(t=>S.ev.recs[t])
    return {frames,decisions}
  })()`)
}
