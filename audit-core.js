/* ÉTÈ audit core: sensor gaps, decision chain, witness receipts, blind-spot reach, intent scores.
   Pure functions under one namespace, so nothing here touches the page or clashes with studio.js. */
const ETE_AUDIT = (() => {
  'use strict'
  const SENSOR = /sensor|camera|lidar|radar|sonar|telemetry|record|gps|gnss/i
  const OFF = /(^|[^a-z])(off|disabled?|paused?|stop(ped)?|muted?)([^a-z]|$)/i
  const ON = /(^|[^a-z])(on|enabled?|resumed?|start(ed)?)([^a-z]|$)/i
  function sensorAction(ctx){
    const a = (ctx && ctx.action || '').replace(/_/g, ' ')
    return !SENSOR.test(a) ? null : OFF.test(a) ? 'off' : ON.test(a) ? 'on' : null
  }

  // A reported switch is context. Matching it by sensor avoids pairing lidar_off with camera_on.
  const sensorName = ctx => ctx?.action?.match(SENSOR)?.[0].toLowerCase()
  function cadence(track){
    const steps = track.slice(1).map((p,i) => p[0]-track[i][0]).sort((a,b) => a-b)
    return steps[Math.floor((steps.length-1)/2)] || null
  }
  function intervals(track, context, usual, until){
    const out = [], off = new Map()
    if (!(usual > 0)) return out
    for (let i=0; i<track.length; i++){
      const from = track[i][0], ctx = context?.[from], act = sensorAction(ctx)
      if (act === 'off') off.set(sensorName(ctx), from)
      if (act === 'on') off.delete(sensorName(ctx))
      const to = track[i+1]?.[0] ?? null, elapsed = (to ?? until) - from
      if (elapsed > 2*usual){
        const stopped_by = [...off.values()].sort((a,b) => b-a)
        out.push({from, to, usual, silent_s:+elapsed.toFixed(3), stopped_by,
          action:stopped_by.length ? context[stopped_by[0]].action : null})
      }
    }
    return out
  }
  // Retrospective review only counts intervals bounded by two received fixes.
  function gaps(ag){
    const tr = ag.track || []
    return intervals(tr, ag.context, cadence(tr), tr.at(-1)?.[0])
  }

  // Receiver time is simulated by the sample clock. Never read a future pose, action or gap label.
  function receive(ag, cut){
    const track = []
    for (const p of ag.track){
      if (p[0] > cut) break
      track.push(p)
    }
    const last = track.at(-1), age = last ? cut-last[0] : null, usual = cadence(track)
    const gaps = intervals(track, ag.context, usual, cut)
    const open = gaps.at(-1)?.to === null
    const reports = track.flatMap(([t]) => {
      const c = ag.context?.[t]
      return sensorAction(c) ? [{t, action:c.action}] : []
    })
    let fastest = 0
    for (let i=1; i<track.length; i++){
      const [t,x,y] = track[i], [prev,a,b] = track[i-1], dt = t-prev
      if (dt > 0 && dt <= 2*usual) fastest = Math.max(fastest, Math.hypot(x-a,y-b)/dt)
    }
    return {track, last, age, usual, gaps, open, reports, speed:fastest*1.25, actor:null}
  }

  // Point reach on the horizontal map. The open test is a disk. A returning fix
  // constrains possible detours to an ellipse. Neither establishes actual entry.
  function reachAt(rx, zones){
    const points = new Map(rx.track.map(([t,x,y]) => [t,{t,x,y}]))
    return rx.gaps.map(g => {
      const A = points.get(g.from), B = points.get(g.to), open = !B
      const budget = rx.speed*(open ? rx.age : g.to-g.from), a = [A.x,A.y], b = B ? [B.x,B.y] : a
      const bounded = budget > 0 && dist(a,b) <= budget + 1e-9
      const hit = bounded ? zones.filter(z => reachMeets(a,b,open ? 2*budget : budget,z._poly)) : []
      return {g,A,B,open,bounded,budget,hit}
    })
  }

  /* hashing */
  const enc = new TextEncoder()
  const hex = b => Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, '0')).join('')
  const unhex = h => new Uint8Array(h.match(/../g).map(x => parseInt(x, 16)))
  const sha = async bytes => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  const ZERO = '0'.repeat(64)
  /* each head hashes the previous head with the next record's commitment, so one head pins every earlier record */
  async function chainHeads(leaves){
    let h = ZERO
    const out = []
    for (const l of leaves){ const cat = new Uint8Array(64); cat.set(unhex(h), 0); cat.set(unhex(l), 32); h = hex(await sha(cat)); out.push(h) }
    return out
  }
  /* the bytes the session key signs in an ete.evidence.v1 bundle: root, chain head and what they describe */
  const signedPayload = b => enc.encode(JSON.stringify({format: b.format, site: b.site, rulepack_sha256: b.rulepack_sha256 || null,
    created: b.created, records: b.records.length, root: b.root, head: b.head, geo: b.geo}))   // geo is left out when absent, so older bundles verify

  /* What a safety controller or authority keeps while the run is reviewed: the head at every Block, Escalate or
     Unknown record, every 25th record and the last. Hashes only: no positions, no clearances. */
  async function receipts(bundle){
    const heads = await chainHeads(bundle.records.map(r => r.commitment)), n = heads.length
    const keep = bundle.records.map((r, i) => i).filter(i => bundle.records[i].verdict !== 'PASS' || i % 25 === 0 || i === n - 1)
    return {format: 'ete.witness.v1', site: bundle.site, root: bundle.root, count: n, created: new Date().toISOString(),
      receipts: keep.map(i => ({seq: i, head: heads[i], t: bundle.records[i].t, subject: bundle.records[i].subject, verdict: bundle.records[i].verdict}))}
  }
  function need(ok, msg){ if (!ok) throw new Error(msg) }
  /* Check a bundle against receipts issued earlier. A changed record shows as a different head from that record on;
     a shortened bundle as receipts past its end. The bundle's own signature cannot show either if it was re-signed. */
  async function checkWitness(bundle, w){
    need(w && w.format === 'ete.witness.v1' && Array.isArray(w.receipts) && w.receipts.length > 0 && w.receipts.length <= 100000, 'Not a witness receipt file (ete.witness.v1).')
    need(bundle && Array.isArray(bundle.records), 'Not an evidence bundle.')
    need(w.site === bundle.site, 'The receipts belong to a different site.')
    need(Number.isInteger(w.count) && w.receipts[0].seq === 0 && w.receipts[w.receipts.length - 1].seq === w.count - 1, 'The receipts are missing their first or last record.')
    const heads = await chainHeads(bundle.records.map(r => r.commitment)), findings = []
    let prev = -1
    for (const r of w.receipts){
      need(Number.isInteger(r.seq) && r.seq > prev && /^[a-f0-9]{64}$/.test(r.head), 'A receipt is malformed.')
      prev = r.seq
      if (r.seq >= heads.length) findings.push({kind: 'truncated', seq: r.seq, t: r.t, subject: r.subject, verdict: r.verdict})
      else if (heads[r.seq] !== r.head) findings.push({kind: 'head_mismatch', seq: r.seq, t: r.t, subject: r.subject, verdict: r.verdict})
    }
    if (heads.length > w.count) findings.push({kind: 'unwitnessed_tail', seq: w.count})
    return {checked: w.receipts.length, findings}
  }

  /* Blind-spot reach: between fixes a and b a machine with top speed v lies in the ellipse |p−a|+|p−b| ≤ vΔt.
     Straight-line distance, so it can overstate reach around obstacles. Non-finite input counts as meeting the zone. */
  const inside = ([x, y], P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++){ const [x1, y1] = P[j], [x2, y2] = P[i]; if ((y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) c = !c } return c }
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
  function reachMeets(a, b, budget, P){
    if (![...a, ...b, budget].every(Number.isFinite)) return true
    if (budget < dist(a, b) - 1e-9 || inside(a, P) || inside(b, P)) return true
    const fs = p => dist(p, a) + dist(p, b)
    for (let i = 0, j = P.length - 1; i < P.length; j = i++){
      const p = P[j], q = P[i], at = u => [p[0] + u * (q[0] - p[0]), p[1] + u * (q[1] - p[1])]
      let lo = 0, hi = 1
      for (let n = 0; n < 60; n++){ const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3; fs(at(m1)) <= fs(at(m2)) ? hi = m2 : lo = m1 }
      if (Math.min(fs(p),fs(at((lo + hi) / 2))) <= budget + 1e-9) return true
    }
    return false
  }

  /* calibrated logistic score from ete-intent 0.2; absent channels take the training mean; band from bootstraps */
  const sig = z => 1 / (1 + Math.exp(-z))
  function score(m, f){
    const x = [1, ...m.names.map(k => f[k] == null ? m.means[k] : f[k])], dot = w => w.reduce((a, wi, i) => a + wi * x[i], 0)
    const b = m.boot.map(w => sig(dot(w))).sort((a, c) => a - c), q = u => b[Math.round(u * (b.length - 1))]
    return {p: sig(dot(m.w)), band: [q(.05), q(.95)], missing: m.names.filter(k => f[k] == null)}
  }
  const covAxis = (xi, fl) => Number.isFinite(xi) && fl > 0 ? Math.max(0, 1 - Math.exp(-Math.max(0, xi / fl - 1) / 3)) : null


  /* Coordinate systems. Transverse Mercator by Krüger's series to n^4 (Karney 2011: sub-millimetre within a
     UTM zone), on WGS 84; ETRS89 (GRS 80) differs by under 0.1 mm in the ellipsoid and is treated alike.
     The local frame of a site is the projected grid minus `origin`: x east, y north along the grid, in metres. */
  const WGS = {a: 6378137, f: 1 / 298.257223563}
  const TM = (() => {
    const n = WGS.f / (2 - WGS.f), n2 = n * n, n3 = n2 * n, n4 = n3 * n
    const A = WGS.a / (1 + n) * (1 + n2 / 4 + n4 / 64)
    const al = [n / 2 - 2 * n2 / 3 + 5 * n3 / 16 + 41 * n4 / 180, 13 * n2 / 48 - 3 * n3 / 5 + 557 * n4 / 1440, 61 * n3 / 240 - 103 * n4 / 140, 49561 * n4 / 161280]
    const be = [n / 2 - 2 * n2 / 3 + 37 * n3 / 96 - n4 / 360, n2 / 48 + n3 / 15 - 437 * n4 / 1440, 17 * n3 / 480 - 37 * n4 / 840, 4397 * n4 / 161280]
    const de = [2 * n - 2 * n2 / 3 - 2 * n3 + 116 * n4 / 45, 7 * n2 / 3 - 8 * n3 / 5 - 227 * n4 / 45, 56 * n3 / 15 - 136 * n4 / 35, 4279 * n4 / 630]
    const e2n = 2 * Math.sqrt(n) / (1 + n)
    return {A, al, be, de, e2n}
  })()
  const RAD = Math.PI / 180, K0 = 0.9996
  function utmFwd(lon, lat, zone, south){
    const l = (lon - (zone * 6 - 183)) * RAD, ph = lat * RAD
    const t = Math.sinh(Math.atanh(Math.sin(ph)) - TM.e2n * Math.atanh(TM.e2n * Math.sin(ph)))
    const xp = Math.atan2(t, Math.cos(l)), ep = Math.atanh(Math.sin(l) / Math.sqrt(1 + t * t))
    let xi = xp, eta = ep
    TM.al.forEach((a, j) => { const k = 2 * (j + 1); xi += a * Math.sin(k * xp) * Math.cosh(k * ep); eta += a * Math.cos(k * xp) * Math.sinh(k * ep) })
    return [500000 + K0 * TM.A * eta, (south ? 10000000 : 0) + K0 * TM.A * xi]
  }
  function utmInv(E, N, zone, south){
    const xi = (N - (south ? 10000000 : 0)) / (K0 * TM.A), eta = (E - 500000) / (K0 * TM.A)
    let xp = xi, ep = eta
    TM.be.forEach((b, j) => { const k = 2 * (j + 1); xp -= b * Math.sin(k * xi) * Math.cosh(k * eta); ep -= b * Math.cos(k * xi) * Math.sinh(k * eta) })
    const chi = Math.asin(Math.sin(xp) / Math.cosh(ep)); let ph = chi
    TM.de.forEach((d, j) => { ph += d * Math.sin(2 * (j + 1) * chi) })
    return [zone * 6 - 183 + Math.atan2(Math.sinh(ep), Math.cos(xp)) / RAD, ph / RAD]
  }
  const mercFwd = (lon, lat) => [WGS.a * lon * RAD, WGS.a * Math.log(Math.tan(Math.PI / 4 + lat * RAD / 2))]
  const mercInv = (x, y) => [x / WGS.a / RAD, (2 * Math.atan(Math.exp(y / WGS.a)) - Math.PI / 2) / RAD]
  /* Moon south polar stereographic on the 1737.4 km sphere, as the LOLA PDS polar grids */
  const MOON_R = 1737400
  const moonSPInv = (x, y) => { const rho = Math.hypot(x, y); return [Math.atan2(x, y) / RAD, -90 + 2 * Math.atan(rho / (2 * MOON_R)) / RAD] }
  /* "EPSG:25831", "urn:ogc:def:crs:EPSG::32733", "CRS84", "local" … → a description, or null if unsupported */
  function parseCRS(name){
    if (name == null) return null
    const s = String(name).trim()
    if (/^(local|local[- ]?met(re|er)s?)$/i.test(s)) return {kind: 'local'}
    if (/CRS84$|(^|:)4326$|EPSG::?4326$/i.test(s)) return {kind: 'lonlat', code: 'EPSG:4326'}
    if (/(^|:)(3857|900913|102100)$/.test(s)) return {kind: 'merc', code: 'EPSG:3857'}
    const m = s.match(/(?:^|:)(32[67]|258)(\d\d)$/)
    if (m){ const zone = +m[2], etrs = m[1] === '258'; if (zone < 1 || zone > 60) return null
      return {kind: 'utm', zone, south: m[1] === '327', code: 'EPSG:' + m[1] + m[2], datum: etrs ? 'ETRS89' : 'WGS 84'} }
    if (/\+proj=stere \+lat_0=-90.*\+R=1737400/.test(s)) return {kind: 'moonsp', code: s}
    return null
  }
  const crsName = c => c.kind === 'utm' ? `${c.datum} / UTM zone ${c.zone}${c.south ? 'S' : 'N'}` : c.kind === 'merc' ? 'WGS 84 / Pseudo-Mercator'
    : c.kind === 'lonlat' ? 'WGS 84 longitude/latitude' : c.kind === 'moonsp' ? 'Moon south polar stereographic' : 'Local site grid'
  /* site geo {crs, origin} → local [x,y] to [lon, lat] (null for a local grid) */
  function toLonLat(geo, x, y){
    const c = geo && parseCRS(geo.crs); if (!c) return null
    const E = geo.origin[0] + x, N = geo.origin[1] + y
    return c.kind === 'utm' ? utmInv(E, N, c.zone, c.south) : c.kind === 'merc' ? mercInv(E, N) : c.kind === 'moonsp' ? moonSPInv(E, N) : null
  }
  /* angle from grid north to true north at the local origin, degrees, positive when true north lies east of grid north */
  function convergence(geo){
    const c = geo && parseCRS(geo.crs); if (!c || c.kind !== 'utm') return null
    const [lon, lat] = utmInv(geo.origin[0], geo.origin[1], c.zone, c.south), [E2, N2] = utmFwd(lon, lat + 0.001, c.zone, c.south)
    return Math.atan2(E2 - geo.origin[0], N2 - geo.origin[1]) / RAD
  }
  /* Prepare a projection for imported coordinates. input: parsed CRS of the file; pts: a sample of [x,y] in it.
     Longitude/latitude and Web Mercator are taken to the UTM zone of their centre, so distances are true metres
     to within the UTM scale error (under 0.04 % inside a zone). Returns {fwd([x,y]) → projected [E,N], crs}. */
  function importProjection(input, pts){
    if (input.kind === 'local') return {fwd: p => p, crs: null}
    if (input.kind === 'utm') return {fwd: p => p, crs: input.code}
    const toLL = input.kind === 'merc' ? p => mercInv(p[0], p[1]) : p => p
    const ll = pts.map(toLL), lon = ll.reduce((a, p) => a + p[0], 0) / ll.length, lat = ll.reduce((a, p) => a + p[1], 0) / ll.length
    if (!(Math.abs(lat) <= 84)) throw new Error('UTM covers latitudes up to 84°: use a polar projection for this site')
    const zone = Math.min(60, Math.floor((lon + 180) / 6) + 1), south = lat < 0
    return {fwd: p => { const q = toLL(p); return utmFwd(q[0], q[1], zone, south) }, crs: 'EPSG:' + (south ? 327 : 326) + String(zone).padStart(2, '0')}
  }

  return {utmFwd, utmInv, mercFwd, mercInv, moonSPInv, parseCRS, crsName, toLonLat, convergence, importProjection,
          SENSOR, ON, OFF, sensorAction, sensorName, gaps, receive, reachAt, hex, unhex, sha, chainHeads, signedPayload, receipts, checkWitness, inside, reachMeets, score, covAxis}
})()
