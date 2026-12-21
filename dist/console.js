"use strict";
/* ÉTÈ operator console: one site, one moment, plain words. Uses engine.js for every verdict, so it agrees with the
   research studio and the tests. No playback: the operator moves through time with the slider, the step buttons
   and the alarm buttons. */
(() => {
  const $ = id => document.getElementById(id)
  const NS = 'http://www.w3.org/2000/svg'
  const WORD = {PASS: 'Clear', ESCALATE: 'Warning', BLOCK: 'Stop', UNKNOWN: 'No data'}
  const ACT = {PASS: 'Continue', ESCALATE: 'Slow down; the supervisor decides', BLOCK: 'Stop before the line', UNKNOWN: 'Treat as unsafe until a position arrives'}
  const COL = {PASS: '#2f7d3a', ESCALATE: '#b7791f', BLOCK: '#b74428', UNKNOWN: '#55565c'}
  const TYPE = {agv: 'automated vehicle', truck: 'haul truck', drone: 'drone', boat: 'surface robot', rover: 'rover', person: 'person', crane: 'crane', vessel: 'vessel', ship: 'vessel'}
  const SRC = {law: 'Law', site: 'Site document', assumed: 'Assumed, to confirm'}
  const C = {site: null, run: null, k: 0, sel: null, tab: 'machines', alarms: [], onlyProblems: true}
  const m1 = v => !Number.isFinite(v) ? '—' : (Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(1)) + ' m'
  const tOf = k => +(k * C.site.dt).toFixed(3)
  const nameOf = ref => { const z = C.site.zones.find(x => x.id === ref) || C.site.hazards.find(x => x.id === ref); return z ? LL(z.name) : (ref || '') }
  const ruleOf = ref => C.site.zones.find(x => x.id === ref) || C.site.hazards.find(x => x.id === ref) || null
  const agName = ag => ag.id + (TYPE[ag.type] ? ' · ' + TYPE[ag.type] : '')

  /* ───────── site ───────── */
  function pick(site, keepT){
    C.site = prepare(site)
    C.run = runSite(C.site)
    C.alarms = alarmsOf()
    C.k = keepT != null ? Math.min(C.run.steps - 1, Math.round(keepT / C.site.dt)) : firstProblem()
    C.sel = null
    $('siteName').textContent = LL(site.name)
    $('siteNote').textContent = site._imported ? 'Your files' : (site.trace ? LL(site.trace) : (BASEMAPS[site.id] ? 'Real place, openly licensed map' : 'Synthetic example'))
    const b = BASEMAPS[site.id]
    $('credit').textContent = b ? LL(b.attr) + ' · ' + b.crsName : (site.blurb ? LL(site.blurb) : '')
    $('slider').max = C.run.steps - 1
    $('clockOf').textContent = 'of ' + fmtT(site.T)
    drawStatic(); drawStrip(); seek(C.k)
  }
  function firstProblem(){ const a = C.alarms.find(x => x.to !== 'PASS'); return a ? a.k : 0 }

  /* worst state of every subject at step k */
  function rowsAt(k){
    const out = C.site.agents.map(ag => ({ag, r: C.run.rows[ag.id][k]}))
    return out
  }
  function worstAt(k){
    let w = 'PASS'
    for (const ag of C.site.agents){ const v = C.run.rows[ag.id][k].worst.v; if (RANK[v] > RANK[w]) w = v }
    const e = C.run.rows.egress[k]; if (e && RANK[e.v] > RANK[w]) w = e.v
    return w
  }

  /* the alarm log: every change of status, per machine and for escape routes */
  function alarmsOf(){
    const out = []
    for (const ag of C.site.agents){
      let prev = 'PASS', prevRef = null
      C.run.rows[ag.id].forEach((r, k) => {
        const v = r.worst.v, ref = v === 'PASS' ? null : r.worst.ref
        if (v !== prev || (v !== 'PASS' && ref !== prevRef)) out.push({k, t: r.t, who: ag.id, from: prev, to: v, ref, gap: r.worst.gap || null})
        prev = v; prevRef = ref
      })
    }
    if (C.site.egress){
      let prev = 'PASS'
      C.run.rows.egress.forEach((r, k) => { if (r.v !== prev) out.push({k, t: r.t, who: 'Escape routes', from: prev, to: r.v, ref: null, egress: r.e}); prev = r.v })
    }
    for (const p of C.run.plan) if (p.v !== 'PASS') out.push({k: 0, t: 0, who: 'Site layout', from: 'PASS', to: p.v, ref: null, plan: p})
    return out.sort((a, b) => a.k - b.k || RANK[b.to] - RANK[a.to])
  }

  /* one sentence that says what is happening and why */
  function explain(ag, r){
    const w = r.worst
    if (w.v === 'UNKNOWN'){
      const g = w.gap
      if (!g) return `${ag.id}: a value could not be computed, so no rule can be checked.`
      const off = g.stopped_by && g.stopped_by.length ? ` It reported "${g.action || 'sensor off'}" just before going quiet.` : ''
      const rc = reachNow(ag, r.t), reach = rc ? ` By now it could be up to ${m1(rc.R)} from its last fix${rc.hit.length ? `, which reaches ${rc.hit.map(z => LL(z.name)).join(', ')}` : ', which reaches no keep-out zone'}.` : ''
      return `${ag.id} has sent no position for ${rc ? rc.age.toFixed(0) : (r.t - g.from).toFixed(0)} s.${off}${reach} Its position is unknown, so no rule can be checked.`
    }
    if (!w.ref) return `${ag.id} is not near any rule that applies to a ${TYPE[ag.type] || ag.type}.`
    const z = ruleOf(w.ref), name = nameOf(w.ref)
    if (z && z.kind === 'keepin'){
      return `${ag.id} must stay ${z.d} m inside ${name}. Margin ${m1(w.c)}${w.c < 0 ? ': it is over the line' : w.v === 'ESCALATE' ? ', within the ' + z.band + ' m warning band' : ''}.`
    }
    const setback = z ? z.d : 0, band = z && z.band != null ? z.band : 4
    const dist = w.c + ag.r + setback
    const where = dist < 0 ? `inside ${name}` : `${m1(dist)} from ${name}`
    return `${ag.id} is ${where}. The rule keeps it ${setback} m away, plus its own ${ag.r} m radius; the warning starts ${band} m before that. Margin ${m1(w.c)}.`
  }

  /* while a machine is silent: where it could be by now, from the last fix and 1.25 × its fastest observed speed */
  function reachNow(ag, t){
    if (!ag._gaps || !ag._gaps.length) return null
    const rx = ETE_AUDIT.receive(ag, t)
    if (!rx.open || !rx.last || !(rx.speed > 0)) return null
    const r = ETE_AUDIT.reachAt(rx, C.site.zones.filter(z => z.kind === 'keepout' && z.applies.includes(ag.type))).at(-1)
    return r && r.open ? {x: rx.last[1], y: rx.last[2], R: rx.speed * rx.age, age: rx.age, hit: r.hit} : null
  }

  /* ───────── map ───────── */
  let VB = null
  function frame(){
    const e = C.site.extent, w = e[2] - e[0], h = e[3] - e[1], pad = Math.max(w, h) * 0.03
    VB = {x0: e[0] - pad, y0: e[1] - pad, w: w + 2 * pad, h: h + 2 * pad}
    return VB
  }
  const P = (x, y) => [x, VB.y0 + VB.h - (y - VB.y0)]
  const pts = arr => arr.map(p => P(p[0], p[1]).map(v => +v.toFixed(2)).join(',')).join(' ')
  function el(tag, attrs, parent, text){
    const n = document.createElementNS(NS, tag)
    for (const k in attrs) n.setAttribute(k, attrs[k])
    if (text != null) n.textContent = text
    if (parent) parent.appendChild(n)
    return n
  }
  function drawStatic(){
    const svg = $('map'), g = $('mapStatic'), v = frame(), s = C.site
    svg.setAttribute('viewBox', `${v.x0} ${v.y0} ${v.w} ${v.h}`)
    g.textContent = ''
    const u = Math.max(v.w, v.h) / 1000            /* one "pixel" in metres at the default size */
    C.u = u
    el('rect', {x: v.x0, y: v.y0, width: v.w, height: v.h, fill: '#f6f6f5'}, g)
    const b = BASEMAPS[s.id]
    if (b && b.img){
      const [x0, y0, x1, y1] = b.bounds, tl = P(x0, y1)
      el('image', {href: b.img, x: tl[0], y: tl[1], width: x1 - x0, height: y1 - y0, preserveAspectRatio: 'none', opacity: .55}, g)
    } else {
      for (let x = Math.ceil(v.x0 / 50) * 50; x < v.x0 + v.w; x += 50){ const a = P(x, v.y0), b2 = P(x, v.y0 + v.h); el('line', {x1: a[0], y1: a[1], x2: b2[0], y2: b2[1], stroke: '#e4e4e2', 'stroke-width': u}, g) }
      for (let y = Math.ceil(v.y0 / 50) * 50; y < v.y0 + v.h; y += 50){ const a = P(v.x0, y), b2 = P(v.x0 + v.w, y); el('line', {x1: a[0], y1: a[1], x2: b2[0], y2: b2[1], stroke: '#e4e4e2', 'stroke-width': u}, g) }
    }
    const defs = el('defs', {}, g)
    const pat = el('pattern', {id: 'ko', width: 10 * u, height: 10 * u, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)'}, defs)
    el('rect', {width: 10 * u, height: 10 * u, fill: 'rgba(183,68,40,.10)'}, pat)
    el('line', {x1: 0, y1: 0, x2: 0, y2: 10 * u, stroke: 'rgba(183,68,40,.45)', 'stroke-width': 2.4 * u}, pat)
    for (const z of s.zones){
      const ko = z.kind === 'keepout'
      const poly = el('polygon', {points: pts(z._poly), fill: ko ? 'url(#ko)' : 'rgba(31,95,168,.05)', stroke: ko ? '#b74428' : '#1f5fa8',
        'stroke-width': 2 * u, 'stroke-dasharray': ko ? '' : `${8 * u} ${5 * u}`, 'data-zone': z.id, class: 'hit'}, g)
      el('title', {}, poly, LL(z.name) + (ko ? ' · keep out ' : ' · stay inside ') + z.d + ' m')
      const c = z._poly.reduce((a, p) => [a[0] + p[0] / z._poly.length, a[1] + p[1] / z._poly.length], [0, 0]), q = P(c[0], c[1])
      el('text', {x: q[0], y: q[1], 'font-size': 13 * u, 'text-anchor': 'middle', class: 'zlabel'}, g, LL(z.name))
    }
    if (s.egress){
      const N = Object.fromEntries(s.egress.nodes.map(n => [n.id, n]))
      C.egressLines = s.egress.edges.map(([a, b2]) => { const A = P(N[a].x, N[a].y), B = P(N[b2].x, N[b2].y)
        return el('line', {x1: A[0], y1: A[1], x2: B[0], y2: B[1], stroke: '#2f7d3a', 'stroke-width': 2.5 * u, 'data-e': a + '|' + b2}, g) })
      for (const n of s.egress.nodes){ const q = P(n.x, n.y)
        if (n.exit) { el('rect', {x: q[0] - 6 * u, y: q[1] - 6 * u, width: 12 * u, height: 12 * u, fill: '#2f7d3a'}, g); el('text', {x: q[0] + 9 * u, y: q[1] + 4 * u, 'font-size': 12 * u, class: 'zlabel'}, g, 'Exit ' + n.id) }
        else if (n.assembly) { el('circle', {cx: q[0], cy: q[1], r: 7 * u, fill: '#fff', stroke: '#2f7d3a', 'stroke-width': 2.5 * u}, g); el('text', {x: q[0] + 10 * u, y: q[1] + 4 * u, 'font-size': 12 * u, class: 'zlabel'}, g, 'Assembly ' + n.id) } }
    } else C.egressLines = null
    for (const ag of s.agents){
      el('polyline', {points: pts(ag.track.map(p => [p[1], p[2]])), fill: 'none', stroke: '#141418', 'stroke-opacity': .25, 'stroke-width': 1.6 * u}, g)
    }
    /* scale bar and north */
    const nice = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000].find(n => n > v.w / 8) || 1000
    const a = [v.x0 + v.w * 0.03, v.y0 + v.h * 0.95]
    el('rect', {x: a[0] - 4 * u, y: a[1] - 18 * u, width: nice + 8 * u, height: 26 * u, fill: 'rgba(255,255,255,.85)'}, g)
    el('line', {x1: a[0], y1: a[1], x2: a[0] + nice, y2: a[1], stroke: '#141418', 'stroke-width': 3 * u}, g)
    el('text', {x: a[0], y: a[1] - 6 * u, 'font-size': 12 * u, class: 'zlabel', 'text-anchor': 'start'}, g, nice + ' m')
    const n0 = [v.x0 + v.w * 0.965, v.y0 + v.h * 0.89]
    el('path', {d: `M${n0[0]} ${n0[1] - 16 * u} L${n0[0] - 7 * u} ${n0[1] + 6 * u} L${n0[0]} ${n0[1]} L${n0[0] + 7 * u} ${n0[1] + 6 * u}Z`, fill: '#141418'}, g)
    el('text', {x: n0[0], y: n0[1] + 20 * u, 'font-size': 12 * u, 'text-anchor': 'middle', class: 'zlabel'}, g, s.geo ? 'grid N' : 'N')
  }
  function drawLive(){
    const g = $('mapLive'), u = C.u, t = tOf(C.k), s = C.site
    g.textContent = ''
    for (const h of s.hazards){ const R = hazR(h, t); if (R < 0) continue; const q = P(h.c[0], h.c[1])
      el('circle', {cx: q[0], cy: q[1], r: R, fill: 'rgba(183,121,31,.16)', stroke: '#b7791f', 'stroke-width': 2 * u}, g)
      if (h.d) el('circle', {cx: q[0], cy: q[1], r: R + h.d, fill: 'none', stroke: '#b7791f', 'stroke-width': 1.2 * u, 'stroke-dasharray': `${5 * u} ${4 * u}`}, g)
      el('text', {x: q[0], y: q[1] - R - 6 * u, 'font-size': 12 * u, 'text-anchor': 'middle', class: 'zlabel'}, g, LL(h.name)) }
    if (C.egressLines){ const e = C.run.rows.egress[C.k].e, open = new Set(e ? e.open.map(([a, b]) => a + '|' + b) : [])
      for (const L1 of C.egressLines){ const ok = open.has(L1.getAttribute('data-e')); L1.setAttribute('stroke', ok ? '#2f7d3a' : '#b74428'); L1.setAttribute('stroke-dasharray', ok ? '' : `${6 * u} ${5 * u}`) } }
    for (const ag of s.agents){
      const r = C.run.rows[ag.id][C.k], v = r.worst.v
      const k0 = Math.max(0, C.k - Math.round(Math.min(30, s.T / 10) / s.dt))
      const trail = C.run.rows[ag.id].slice(k0, C.k + 1).filter(x => x.worst.v !== 'UNKNOWN').map(x => [x.pose[1], x.pose[2]])
      if (trail.length > 1) el('polyline', {points: pts(trail), fill: 'none', stroke: COL[v], 'stroke-width': 3 * u, 'stroke-dasharray': v === 'UNKNOWN' ? `${4 * u} ${4 * u}` : ''}, g)
      const rc = v === 'UNKNOWN' ? reachNow(ag, t) : null
      if (rc){ const c0 = P(rc.x, rc.y)
        el('circle', {cx: c0[0], cy: c0[1], r: rc.R + ag.r, fill: rc.hit.length ? 'rgba(183,68,40,.07)' : 'rgba(85,86,92,.05)', stroke: rc.hit.length ? '#b74428' : '#55565c', 'stroke-width': 1.6 * u, 'stroke-dasharray': `${6 * u} ${4 * u}`}, g)
        el('text', {x: c0[0], y: c0[1] - rc.R - ag.r - 5 * u, 'font-size': 12 * u, 'text-anchor': 'middle', class: 'zlabel'}, g, `could be anywhere in here after ${rc.age.toFixed(0)} s`) }
      const q = rc ? P(rc.x, rc.y) : P(r.pose[1], r.pose[2]), rad = Math.max(ag.r, 6 * u), sel = C.sel && C.sel.kind === 'agent' && C.sel.id === ag.id
      const dot = el('circle', {cx: q[0], cy: q[1], r: rad, fill: v === 'UNKNOWN' ? '#fff' : COL[v], stroke: sel ? '#141418' : COL[v], 'stroke-width': (sel ? 4 : 2) * u,
        'stroke-dasharray': v === 'UNKNOWN' ? `${3 * u} ${2 * u}` : '', 'data-agent': ag.id, class: 'hit'}, g)
      el('title', {}, dot, ag.id + ' · ' + WORD[v])
      el('text', {x: q[0] + rad + 4 * u, y: q[1] - rad - 2 * u, 'font-size': 14 * u, class: 'alabel'}, g, ag.id + ' · ' + WORD[v] + (rc ? ' (last fix)' : ''))
    }
    if (C.sel && C.sel.kind === 'zone'){ const z = s.zones.find(x => x.id === C.sel.id); if (z) el('polygon', {points: pts(z._poly), fill: 'none', stroke: '#141418', 'stroke-width': 4 * u}, g) }
  }

  /* ───────── timeline strip ───────── */
  function drawStrip(){
    const svg = $('strip'), s = C.site, subjects = s.agents.map(a => ({id: a.id, rows: C.run.rows[a.id], v: r => r.worst.v}))
    if (s.egress) subjects.push({id: 'Escape routes', rows: C.run.rows.egress, v: r => r.v})
    const W = 1000, lab = 120, rh = 18, H = subjects.length * (rh + 6) + 20
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`)
    svg.textContent = ''
    const X = k => lab + (W - lab - 10) * k / Math.max(1, C.run.steps - 1)
    subjects.forEach((sub, i) => {
      const y = 4 + i * (rh + 6)
      el('text', {x: 0, y: y + 13, 'font-size': 12, class: 'slabel'}, svg, sub.id.length > 16 ? sub.id.slice(0, 15) + '…' : sub.id)
      let a = 0
      for (let k = 1; k <= sub.rows.length; k++){
        if (k === sub.rows.length || sub.v(sub.rows[k]) !== sub.v(sub.rows[a])){
          const v = sub.v(sub.rows[a])
          el('rect', {x: X(a), y, width: Math.max(1, X(k) - X(a)), height: rh, fill: v === 'UNKNOWN' ? 'url(#unk)' : COL[v], opacity: v === 'PASS' ? .35 : 1}, svg)
          a = k
        }
      }
    })
    const defs = el('defs', {}, svg), pat = el('pattern', {id: 'unk', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)'}, defs)
    el('rect', {width: 6, height: 6, fill: '#fff'}, pat); el('line', {x1: 0, y1: 0, x2: 0, y2: 6, stroke: '#55565c', 'stroke-width': 2.5}, pat)
    for (let i = 0; i <= 4; i++){ const k = Math.round((C.run.steps - 1) * i / 4); el('text', {x: X(k), y: H - 4, 'font-size': 11, 'text-anchor': i === 0 ? 'start' : i === 4 ? 'end' : 'middle', class: 'slabel'}, svg, fmtT(tOf(k))) }
    C.cursor = el('line', {x1: 0, y1: 0, x2: 0, y2: H - 16, stroke: '#141418', 'stroke-width': 2}, svg)
    C.stripX = X
    svg.onclick = e => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(svg.getScreenCTM().inverse())
      seek(Math.round((q.x - lab) / (W - lab - 10) * (C.run.steps - 1))) }
  }

  /* ───────── panels ───────── */
  const unknownNote = (ag, r) => { const rc = reachNow(ag, r.t); return rc && rc.hit.length ? 'could reach ' + rc.hit.map(z => LL(z.name)).join(', ') : 'position unknown' }
  const tag = v => `<b class="tag ${v}">${WORD[v]}</b>`
  function drawStatus(){
    const w = worstAt(C.k), t = tOf(C.k), n = v => C.site.agents.filter(a => C.run.rows[a.id][C.k].worst.v === v).length
    const head = {PASS: 'All machines clear', ESCALATE: 'Warning: supervisor attention needed', BLOCK: 'Stop: a machine is over a line', UNKNOWN: 'No data: a machine cannot be checked'}[w]
    const e = C.run.rows.egress[C.k], eg = e && e.e ? e.e.out.filter(o => o.v !== 'PASS').map(o => `Assembly ${o.ap}: ${o.exits.length ? o.exits.length + ' exit left' : 'no exit reachable'}`).join(' · ') : ''
    $('status').className = 'card status s-' + w
    $('status').innerHTML = `<div class="cap">Status at ${esc(fmtT(t))}</div><div class="big">${esc(head)}</div>
      <div class="counts">${['BLOCK', 'UNKNOWN', 'ESCALATE', 'PASS'].map(v => `<span>${tag(v)} ${n(v)}</span>`).join('')}</div>${eg ? `<p class="small">${esc(eg)}</p>` : ''}`
  }
  function paneMachines(){
    const rows = rowsAt(C.k).sort((a, b) => RANK[b.r.worst.v] - RANK[a.r.worst.v])
    const sel = C.sel && C.sel.kind === 'agent' ? C.site.agents.find(a => a.id === C.sel.id) : null
    const zsel = C.sel && C.sel.kind === 'zone' ? C.site.zones.find(z => z.id === C.sel.id) : null
    let html = ''
    if (sel){ const r = C.run.rows[sel.id][C.k]; html += `<div class="detail"><div class="row between"><b>${esc(agName(sel))}</b>${tag(r.worst.v)}</div><p>${esc(explain(sel, r))}</p><p class="act">Action: ${esc(ACT[r.worst.v])}</p>${ruleBox(r.worst.ref)}<button class="linkbtn" data-clear="1" type="button">Close</button></div>` }
    if (zsel) html += `<div class="detail"><div class="row between"><b>${esc(LL(zsel.name))}</b><span class="muted">${zsel.kind === 'keepout' ? 'Keep-out zone' : 'Stay-inside zone'}</span></div>${ruleBox(zsel.id)}<button class="linkbtn" data-clear="1" type="button">Close</button></div>`
    html += `<table class="tbl"><thead><tr><th>Machine</th><th>Status</th><th>Nearest rule</th><th class="r">Margin</th><th>Action</th></tr></thead><tbody>` +
      rows.map(({ag, r}) => `<tr class="click${sel && sel.id === ag.id ? ' on' : ''}" data-agent="${esc(ag.id)}" tabindex="0"><td><b>${esc(ag.id)}</b><div class="muted small">${esc(TYPE[ag.type] || ag.type)}</div></td><td>${tag(r.worst.v)}</td><td>${esc(r.worst.v === 'UNKNOWN' ? unknownNote(ag, r) : nameOf(r.worst.ref) || 'none nearby')}</td><td class="r num">${esc(r.worst.v === 'UNKNOWN' ? '—' : m1(r.worst.c))}</td><td class="small">${esc(ACT[r.worst.v])}</td></tr>`).join('') + '</tbody></table>'
    html += `<p class="muted small">Click a machine or a zone, on the map or here, to see why.</p>`
    $('pane-machines').innerHTML = html
  }
  function ruleBox(ref){
    const z = ruleOf(ref); if (!z) return ''
    const src = z.src || {}, isHaz = !z.kind
    return `<div class="rule"><div class="cap">Rule</div><p>${esc(isHaz ? `Keep ${z.d} m from the edge of ${LL(z.name)}, which grows ${z.rate} m/s from ${fmtT(z.t0)}.` : z.kind === 'keepout' ? `Keep out of ${LL(z.name)}: ${z.d} m setback, warning band ${z.band} m, heights ${z.z[0]}–${z.z[1]} m, applies to ${z.applies.join(', ')}.` : `Stay inside ${LL(z.name)}: ${z.d} m from its edge, warning band ${z.band} m, applies to ${z.applies.join(', ')}.`)}</p>
      <p class="small"><b>Source:</b> ${esc(LL(z.cite))}</p><p class="small"><b class="src ${esc(src.kind || '')}">${esc(SRC[src.kind] || src.kind || '')}</b> ${esc(src.note ? LL(src.note) : '')}</p></div>`
  }
  function paneAlarms(){
    const list = C.alarms.filter(a => !C.onlyProblems || a.to !== 'PASS')
    $('pane-alarms').innerHTML = `<div class="row between"><label class="small"><input type="checkbox" id="onlyProb" ${C.onlyProblems ? 'checked' : ''}> Problems only (hide returns to Clear)</label><button class="btn" id="dlAlarms" type="button">Download CSV</button></div>
      <table class="tbl"><thead><tr><th>Time</th><th>Who</th><th>Change</th><th>Rule or cause</th></tr></thead><tbody>` +
      (list.length ? list.map((a, i) => `<tr class="click${a.k === C.k ? ' on' : ''}" data-k="${a.k}" tabindex="0"><td class="num">${esc(fmtT(a.t))}</td><td>${esc(a.who)}</td><td>${tag(a.from)} → ${tag(a.to)}</td><td class="small">${esc(cause(a))}</td></tr>`).join('')
        : '<tr><td colspan="4">No alarms in this run.</td></tr>') + '</tbody></table>'
    $('onlyProb').onchange = e => { C.onlyProblems = e.target.checked; paneAlarms() }
    $('dlAlarms').onclick = () => save(`ete-alarms-${C.site.id}.csv`, 'time_s,who,from,to,code_from,code_to,cause\n' + C.alarms.map(a => [a.t, a.who, WORD[a.from], WORD[a.to], a.from, a.to, cause(a)].map(csv).join(',')).join('\n') + '\n', 'text/csv')
  }
  const csv = v => /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v)
  function cause(a){
    if (a.plan) return `${nameOf(a.plan.a)} is ${m1(a.plan.dist)} from ${nameOf(a.plan.b)}; needs ${a.plan.min} m`
    if (a.egress) return a.egress.out.map(o => `assembly ${o.ap}: ${o.exits.length} exit${o.exits.length === 1 ? '' : 's'} reachable`).join('; ')
    if (a.to === 'UNKNOWN') return a.gap ? `no position ${fmtT(a.gap.from)}–${fmtT(a.gap.to)}${a.gap.action ? ', after "' + a.gap.action + '"' : ''}` : 'value could not be computed'
    if (a.to === 'PASS') return 'back to clear'
    return nameOf(a.ref)
  }
  function paneRules(){
    const s = C.site
    $('pane-rules').innerHTML = `<p class="small muted">Every distance comes with its source. "Assumed" means it must be confirmed with the site before any decision.</p><table class="tbl"><thead><tr><th>Zone</th><th>Kind</th><th class="r">Setback</th><th class="r">Warning</th><th>Applies to</th><th>Source</th></tr></thead><tbody>` +
      s.zones.map(z => `<tr class="click" data-zone="${esc(z.id)}" tabindex="0"><td><b>${esc(LL(z.name))}</b></td><td class="small">${z.kind === 'keepout' ? 'Keep out' : 'Stay inside'}</td><td class="r num">${z.d} m</td><td class="r num">${z.band} m</td><td class="small">${esc(z.applies.join(', '))}</td><td class="small">${esc(LL(z.cite))}<br><b class="src ${esc(z.src?.kind || '')}">${esc(SRC[z.src?.kind] || '')}</b></td></tr>`).join('') +
      s.hazards.map(h => `<tr><td><b>${esc(LL(h.name))}</b></td><td class="small">Spreading hazard</td><td class="r num">${h.d} m</td><td class="r num">4 m</td><td class="small">all but drones</td><td class="small">${esc(LL(h.cite))}</td></tr>`).join('') +
      (s.plan || []).map(p => `<tr><td><b>${esc(nameOf(p.a))} ↔ ${esc(nameOf(p.b))}</b></td><td class="small">Layout distance</td><td class="r num">${p.min} m</td><td class="r num">10 m</td><td class="small">the plan</td><td class="small">${esc(LL(p.cite))}</td></tr>`).join('') + '</tbody></table>'
  }
  function paneReport(){
    const s = C.site, dt = s.dt
    const lines = s.agents.map(ag => { const rows = C.run.rows[ag.id], c = {PASS: 0, ESCALATE: 0, BLOCK: 0, UNKNOWN: 0}; rows.forEach(r => c[r.worst.v]++)
      const first = rows.findIndex(r => r.worst.v !== 'PASS')
      return `<tr><td><b>${esc(ag.id)}</b></td>${['PASS', 'ESCALATE', 'BLOCK', 'UNKNOWN'].map(v => `<td class="r num">${(c[v] * dt).toFixed(0)} s</td>`).join('')}<td class="num">${first < 0 ? '—' : esc(fmtT(rows[first].t))}</td></tr>` }).join('')
    $('pane-report').innerHTML = `<table class="tbl"><thead><tr><th>Machine</th><th class="r">Clear</th><th class="r">Warning</th><th class="r">Stop</th><th class="r">No data</th><th>First alarm</th></tr></thead><tbody>${lines}</tbody></table>
      <div class="detail"><b>Signed evidence</b><p class="small">One record per machine and time step: verdict, rule, citation and margin in millimetres; never raw positions. Hashed, chained and signed with a key made in this browser. The same file opens in the research studio's Cryptography pane. A session key only shows the file is unchanged since signing: give a copy to a separate party, such as the port authority, at review time.</p>
      <div class="row"><button class="btn solid" id="dlEv" type="button">Download signed evidence</button><label class="btn">Check an evidence file<input type="file" id="vIn" accept=".json" hidden></label></div><p class="msg" id="evMsg" role="status"></p></div>`
    $('dlEv').onclick = async () => { $('evMsg').textContent = 'Signing…'
      try { const E = await evidenceOf(s, C.run, await rulePackHashOf(s)); save(`ete-evidence-${s.id}.json`, JSON.stringify(bundleOf(s, E), null, 1), 'application/json'); $('evMsg').textContent = `Saved ${E.recs.length} records · chain head ${E.head.slice(0, 12)}…` }
      catch (e) { $('evMsg').textContent = 'Not saved: ' + e.message } }
    $('vIn').onchange = async e => { const f = e.target.files[0]; if (!f) return; const [ok, msg] = await verifyBundle(await f.text()); $('evMsg').textContent = (ok ? 'Verified. ' : 'Failed. ') + msg; e.target.value = '' }
  }
  function save(name, data, type){ const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], {type})); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000) }

  function panes(){ ({machines: paneMachines, alarms: paneAlarms, rules: paneRules, report: paneReport})[C.tab]() }
  function seek(k){
    C.k = Math.max(0, Math.min(C.run.steps - 1, k | 0))
    $('slider').value = C.k
    $('clock').textContent = fmtT(tOf(C.k))
    if (C.cursor){ const x = C.stripX(C.k); C.cursor.setAttribute('x1', x); C.cursor.setAttribute('x2', x) }
    drawLive(); drawStatus()
    if (C.tab === 'machines' || C.tab === 'alarms') panes()
    try { history.replaceState(null, '', `#site=${encodeURIComponent(C.site.id)}&time=${tOf(C.k)}`) } catch (e) {}
  }
  function jump(dir){
    const ks = [...new Set(C.alarms.filter(a => a.to !== 'PASS').map(a => a.k))].sort((a, b) => a - b)
    const k = dir > 0 ? ks.find(x => x > C.k) : ks.reverse().find(x => x < C.k)
    if (k != null) seek(k)
  }
  function showTab(name){
    C.tab = name
    for (const t of ['machines', 'alarms', 'rules', 'report']){ $('tab-' + t).setAttribute('aria-selected', t === name); $('pane-' + t).hidden = t !== name }
    panes()
  }
  function select(kind, id){ C.sel = {kind, id}; if (C.tab !== 'machines') showTab('machines'); else paneMachines(); drawLive() }

  /* ───────── wiring ───────── */
  const sp = $('sitePick')
  function fillSites(){ sp.innerHTML = SITES.map(s => `<option value="${esc(s.id)}">${esc(LL(s.name))}</option>`).join('') }
  fillSites()
  sp.onchange = () => pick(structuredClone(SITES.find(s => s.id === sp.value)))
  $('slider').oninput = e => seek(+e.target.value)
  $('stepBack').onclick = () => seek(C.k - 1)
  $('stepFwd').onclick = () => seek(C.k + 1)
  $('prevProb').onclick = () => jump(-1)
  $('nextProb').onclick = () => jump(1)
  for (const t of ['machines', 'alarms', 'rules', 'report']) $('tab-' + t).onclick = () => showTab(t)
  $('openHelp').onclick = () => { const h = $('help'); h.hidden = !h.hidden; $('openHelp').setAttribute('aria-expanded', !h.hidden) }
  const act = e => {
    const a = e.target.closest('[data-agent]'), z = e.target.closest('[data-zone]'), k = e.target.closest('[data-k]'), c = e.target.closest('[data-clear]')
    if (c){ C.sel = null; paneMachines(); drawLive(); return }
    if (a) return select('agent', a.getAttribute('data-agent'))
    if (z) return select('zone', z.getAttribute('data-zone'))
    if (k) return seek(+k.getAttribute('data-k'))
  }
  document.addEventListener('click', e => { if (e.target.closest('.right, #map')) act(e) })
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('tr.click')) { e.preventDefault(); act(e) } })
  $('map').addEventListener('mousemove', e => {
    const svg = $('map'), p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY
    const q = p.matrixTransform(svg.getScreenCTM().inverse()), x = q.x, y = VB.y0 + VB.h - (q.y - VB.y0)
    let txt = `x ${x.toFixed(1)} m E · y ${y.toFixed(1)} m N`
    const ll = C.site.geo ? ETE_AUDIT.toLonLat(C.site.geo, x, y) : null
    if (ll) txt += ` · ${ll[1].toFixed(5)}°, ${ll[0].toFixed(5)}°`
    $('readout').textContent = txt
  })
  $('map').addEventListener('mouseleave', () => { $('readout').textContent = '' })

  /* import */
  const dlg = $('importDlg')
  $('openImport').onclick = () => { $('impMsg').textContent = ''; dlg.showModal() }
  $('tplGeo').onclick = () => save('ete-zones-template.geojson', JSON.stringify(TPL_GEO, null, 1), 'application/json')
  $('tplCsv').onclick = () => save('ete-positions-template.csv', TPL_CSV, 'text/csv')
  $('impGo').onclick = async () => {
    const gf = $('impGeo').files[0], cf = $('impCsv').files[0]
    if (!gf){ $('impMsg').textContent = 'Choose a GeoJSON file of zones first.'; return }
    try {
      const gj = JSON.parse(await gf.text()), csvText = cf ? await cf.text() : null
      const site = siteFromImport(gj, csvText, $('impCrs').value)
      SITES.push(site); fillSites(); sp.value = site.id; dlg.close(); pick(structuredClone(site))
    } catch (e) { $('impMsg').textContent = 'Not loaded: ' + e.message }
  }

  /* start: #site=ID&time=T, else the container terminal */
  const h = new URLSearchParams(location.hash.slice(1))
  const start = SITES.find(s => s.id === h.get('site')) || SITES.find(s => s.id === 'port') || SITES[0]
  sp.value = start.id
  pick(structuredClone(start), h.has('time') ? +h.get('time') : null)
  /* a link pasted into the same tab, or edited by hand */
  addEventListener('hashchange', () => {
    const q = new URLSearchParams(location.hash.slice(1)), s = SITES.find(x => x.id === q.get('site'))
    if (!s) return
    const t = q.has('time') ? +q.get('time') : null
    if (s.id !== C.site.id){ sp.value = s.id; pick(structuredClone(s), t) } else if (t != null && Number.isFinite(t)) seek(Math.round(t / C.site.dt))
  })
})()
