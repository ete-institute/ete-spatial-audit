/* ÉTÈ tensor shell: the intent evidence as a low-rank 3-D tensor field, drawn as its level surface.

   Each evidence check k contributes one rank-1 (CP) term to a field over three axes of the
   intent space, x = control (who planned it), y = concealment (gaps, mismatches), z = geometry
   (reach, coverage):

       F(x, y, z) = Σ_k  w_k · a_k(x) · b_k(y) · c_k(z),    a_k(x) = exp(-(x - μx_k)² / 2σx_k²) …

   so F is a sum of separable terms, the CP form of a rank-K tensor. The shell is the surface
   F = τ, found by marching tetrahedra. Nothing about it is a sphere: its form is whatever the
   checks make it. A check with weight 0 adds nothing; a finding pulls the surface out along
   its axes; missing evidence is drawn as a hollow (negative weight), so what the record cannot
   show is visible as a dent rather than hidden.

   ETE_TENSOR.mount(canvas, {onPick}) → {set(checks), assemble(), destroy()}
   checks: [{id, label, status: 'ok'|'finding'|'missing', x, y, z (0..1), sx, sy, sz (widths), w}]
   Needs three.js (window.THREE). Pure functions are exported for tests: field, surface. */
const ETE_TENSOR = (() => {
'use strict'
const N = 40, TAU = 0.26, LO = 0.18, HI = 0.82   // the field is normalised to peak 1; centres are kept inside [LO, HI] so the surface closes inside the box

function field(checks, gain) {
  // separable terms: precompute each profile along each axis once (that is the point of CP form)
  const terms = termsOf(checks, gain)
  const ax = (mu, s) => Float32Array.from({length: N}, (_, i) => Math.exp(-((i / (N - 1) - mu) ** 2) / (2 * s * s)))
  for (const t of terms) { t.a = ax(t.mx, t.sx); t.b = ax(t.my, t.sy); t.c = ax(t.mz, t.sz) }
  const F = new Float32Array(N * N * N), owner = new Int16Array(N * N * N).fill(-1)
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let l = 0; l < N; l++) {
    let s = 0, best = 0, who = -1
    for (let k = 0; k < terms.length; k++) {
      const t = terms[k], v = t.w * t.a[i] * t.b[j] * t.c[l]
      s += v
      if (v > best) { best = v; who = k }
    }
    const n = (i * N + j) * N + l
    F[n] = s; owner[n] = who
  }
  let peak = 0; for (const v of F) if (v > peak) peak = v
  if (peak > 0) { for (let n = 0; n < F.length; n++) F[n] /= peak }
  return {F, owner, terms, peak}
}

const squeeze = (u) => LO + (HI - LO) * Math.max(0, Math.min(1, u))
function termsOf(checks, gain) {
  return checks.map((c, k) => ({w: (c.w ?? 1) * (gain ? gain[k] : 1) * (c.status === 'missing' ? -0.6 : 1),
    mx: squeeze(c.x), my: squeeze(c.y), mz: squeeze(c.z), sx: c.sx ?? 0.1, sy: c.sy ?? 0.1, sz: c.sz ?? 0.1}))
}
// each term's value at a point: what colours the surface and decides which check a point belongs to
function shares(terms, x, y, z) {
  return terms.map((t) => t.w * Math.exp(-((x - t.mx) ** 2) / (2 * t.sx * t.sx) - ((y - t.my) ** 2) / (2 * t.sy * t.sy) - ((z - t.mz) ** 2) / (2 * t.sz * t.sz)))
}

// marching tetrahedra: 6 tetrahedra per cube, all sharing the cube's main diagonal 0-6
const CORNER = [[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]]
const TETS = [[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]]

function surface({F, owner}, tau = TAU) {
  const pos = [], own = []
  const at = (i, j, l) => F[(i * N + j) * N + l]
  const p = new Array(4), v = new Array(4), o = new Array(4)
  const cut = (a, b) => {
    const t = (tau - v[a]) / (v[b] - v[a])
    return [p[a][0] + t * (p[b][0] - p[a][0]), p[a][1] + t * (p[b][1] - p[a][1]), p[a][2] + t * (p[b][2] - p[a][2])]
  }
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < N - 1; j++) for (let l = 0; l < N - 1; l++) {
    for (const tet of TETS) {
      let inside = 0
      for (let q = 0; q < 4; q++) {
        const c = CORNER[tet[q]], ii = i + c[0], jj = j + c[1], ll = l + c[2]
        p[q] = [ii / (N - 1), jj / (N - 1), ll / (N - 1)]
        v[q] = at(ii, jj, ll); o[q] = owner[(ii * N + jj) * N + ll]
        if (v[q] > tau) inside |= 1 << q
      }
      if (inside === 0 || inside === 15) continue
      const ins = [0, 1, 2, 3].filter((q) => inside & (1 << q)), out = [0, 1, 2, 3].filter((q) => !(inside & (1 << q)))
      const who = o[ins[0]]
      if (ins.length === 1 || ins.length === 3) {
        const [a, rest] = ins.length === 1 ? [ins[0], out] : [out[0], ins]
        pos.push(...cut(a, rest[0]), ...cut(a, rest[1]), ...cut(a, rest[2])); own.push(who, who, who)
      } else {
        const [a, b] = ins, [c, d] = out
        const q1 = cut(a, c), q2 = cut(a, d), q3 = cut(b, d), q4 = cut(b, c)
        pos.push(...q1, ...q2, ...q3, ...q1, ...q3, ...q4); own.push(who, who, who, who, who, who)
      }
    }
  }
  return {pos: new Float32Array(pos), own: Int16Array.from(own)}
}

const COLORS = {ok: [0.80, 0.80, 0.83], finding: [0.86, 0.24, 0.24], missing: [0.95, 0.66, 0.0]}

function mount(cv, {onPick, onHover} = {}) {
  const T = window.THREE
  const renderer = new T.WebGLRenderer({canvas: cv, antialias: true, alpha: true})
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, 0.01, 50)
  scene.add(new T.HemisphereLight(0xffffff, 0x8a8a95, 0.95))
  const sun = new T.DirectionalLight(0xffffff, 0.55); sun.position.set(2, 3, 2.5); scene.add(sun)
  const group = new T.Group(); scene.add(group)
  // the three axes, faint, so the form reads as positioned in the intent space
  const axes = new T.Group(), lm = new T.LineBasicMaterial({color: 0x9a9aa3, transparent: true, opacity: 0.45})
  for (const d of [[1,0,0],[0,1,0],[0,0,1]]) axes.add(new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(-0.5,-0.5,-0.5), new T.Vector3(-0.5+d[0], -0.5+d[1], -0.5+d[2])]), lm))
  group.add(axes)
  const label = (text, at, px = 44) => {
    const c = document.createElement('canvas'), g = c.getContext('2d'), f = `${px}px ui-monospace, Menlo, monospace`
    g.font = f; c.width = Math.ceil(g.measureText(text).width) + 12; c.height = Math.ceil(px * 1.4); g.font = f; g.fillStyle = '#55555c'; g.textBaseline = 'middle'; g.fillText(text, 6, c.height / 2)
    const sp = new T.Sprite(new T.SpriteMaterial({map: new T.CanvasTexture(c), transparent: true, depthWrite: false}))
    sp.scale.set(0.05 * c.width / c.height, 0.05, 1); sp.position.set(...at); axes.add(sp)
  }
  // grid coordinates LO..HI carry check coordinates 0..1 (see squeeze)
  const g0 = LO - 0.5, g1 = HI - 0.5
  label('x control', [0, -0.62, -0.5], 36); label('y concealment', [-0.62, 0, -0.5], 36); label('z geometry', [-0.62, -0.5, 0], 36)
  for (const [v, t] of [[g0, '0'], [g1, '1']]) { label(t, [v, -0.55, -0.5], 36); label(t, [-0.56, v, -0.5], 36); label(t, [-0.5, -0.55, v], 36) }
  let mesh = null, checks = [], gain = [], sel = -1, raf = 0, yaw = 0.7, tilt = 0.45, drag = null, anim = null, paused = false, lastFld = null
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

  function rebuild() {
    if (mesh) { group.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); mesh = null }
    if (!checks.length) return
    const fld = field(checks, gain), {pos} = surface(fld); lastFld = fld
    if (!pos.length) return
    const own = new Int16Array(pos.length / 3), mix = new Float32Array(pos.length)
    for (let n = 0; n < own.length; n++) {
      const v = shares(fld.terms, pos[3 * n], pos[3 * n + 1], pos[3 * n + 2])
      let sum = 0, best = -1, bv = 0
      v.forEach((x, k) => { if (x > 0) { sum += x; const c = COLORS[checks[k].status] || COLORS.ok; mix[3*n] += x*c[0]; mix[3*n+1] += x*c[1]; mix[3*n+2] += x*c[2] } if (x > bv) { bv = x; best = k } })
      own[n] = best
      if (sum > 0) { mix[3*n] /= sum; mix[3*n+1] /= sum; mix[3*n+2] /= sum } else { mix[3*n] = mix[3*n+1] = mix[3*n+2] = 0.8 }
    }
    const g = new T.BufferGeometry()
    const shifted = pos.map((v) => v - 0.5)
    g.setAttribute('position', new T.BufferAttribute(shifted, 3))
    const col = new Float32Array(pos.length)
    for (let n = 0; n < own.length; n++) {
      const base = [mix[3 * n], mix[3 * n + 1], mix[3 * n + 2]]
      const dim = sel >= 0 && own[n] !== sel ? 0.45 : 1
      col[3 * n] = base[0] * dim + (1 - dim) * 0.9; col[3 * n + 1] = base[1] * dim + (1 - dim) * 0.9; col[3 * n + 2] = base[2] * dim + (1 - dim) * 0.92
    }
    g.setAttribute('color', new T.BufferAttribute(col, 3))
    g.computeVertexNormals()
    g.userData.own = own
    mesh = new T.Mesh(g, new T.MeshStandardMaterial({vertexColors: true, roughness: 0.55, metalness: 0.05, side: T.DoubleSide, flatShading: false}))
    group.add(mesh)
  }

  function frame() {
    raf = 0
    const w = cv.clientWidth, h = cv.clientHeight
    if (!w || !h) return
    if (cv.width !== Math.round(w * renderer.getPixelRatio())) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix() }
    if (anim) {
      const t = (performance.now() - anim.t0) / anim.dur
      gain = checks.map((_, k) => Math.max(0, Math.min(1, t * checks.length - k)))
      rebuild()
      if (t >= 1) anim = null
    }
    if (!drag && !reduced && !anim) yaw += 0.0025
    cam.position.set(Math.sin(yaw) * Math.cos(tilt) * 2.4, Math.sin(tilt) * 2.4, Math.cos(yaw) * Math.cos(tilt) * 2.4)
    cam.lookAt(0, 0, 0)
    renderer.render(scene, cam)
    if (anim || (!reduced && !drag) || drag) raf = requestAnimationFrame(frame)
  }
  const kick = () => { if (!raf && !paused) raf = requestAnimationFrame(frame) }

  cv.addEventListener('pointerdown', (e) => { drag = {x: e.clientX, y: e.clientY, yaw, tilt, moved: false}; cv.setPointerCapture(e.pointerId); kick() })
  cv.addEventListener('pointermove', (e) => {
    if (!drag && onHover && mesh && lastFld) {
      const r = cv.getBoundingClientRect(), ray = new T.Raycaster()
      ray.setFromCamera({x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1}, cam)
      const hit = ray.intersectObject(mesh)[0]
      if (hit) { const q = group.worldToLocal(hit.point.clone()), x = q.x + 0.5, y = q.y + 0.5, z = q.z + 0.5
        onHover({x, y, z, terms: shares(lastFld.terms, x, y, z), peak: lastFld.peak, checks}) } else onHover(null)
    }
    if (!drag) return
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y
    if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true
    yaw = drag.yaw - dx * 0.008; tilt = Math.max(-1.2, Math.min(1.2, drag.tilt + dy * 0.008)); kick()
  })
  cv.addEventListener('pointerup', (e) => {
    const d = drag; drag = null; kick()
    if (!d || d.moved || !mesh) return
    const r = cv.getBoundingClientRect(), ray = new T.Raycaster()
    ray.setFromCamera({x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1}, cam)
    const hit = ray.intersectObject(mesh)[0]
    sel = hit ? mesh.geometry.userData.own[hit.face.a] : -1
    rebuild(); kick()
    if (onPick) onPick(sel >= 0 ? checks[sel] : null)
  })

  return {
    set(next) { checks = next.slice(); gain = checks.map(() => 1); sel = -1; rebuild(); kick() },
    assemble(dur = 1800) { if (reduced) { gain = checks.map(() => 1); rebuild(); kick(); return } anim = {t0: performance.now(), dur}; kick() },
    select(id) { const next = id == null ? -1 : checks.findIndex((c) => c.id === id); if (next !== sel) { sel = next; rebuild() } kick() },
    stop() { paused = true; cancelAnimationFrame(raf); raf = 0; drag = null },
    resume() { paused = false; kick() },
    destroy() { cancelAnimationFrame(raf); if (mesh) { mesh.geometry.dispose(); mesh.material.dispose() } renderer.dispose() },
  }
}

// where each of the studio's intent checks sits in (control, concealment, geometry)
const AXES = {record: [.5, .15, .5], gaps: [.35, .75, .4], cause: [.55, .7, .35], reach: [.4, .55, .85], outcome: [.6, .4, .75],
  means: [.75, .65, .55], lead: [.8, .5, .4], cover: [.65, .85, .5], persist: [.85, .35, .6], instruction: [.15, .3, .4],
  reason: [.7, .8, .25], internals: [.9, .6, .2], agentplan: [.85, .55, .45], operatorplan: [.2, .5, .45], coverage: [.45, .3, .9]}
const STATUS = {Verified: 'ok', Flag: 'finding', Unknown: 'missing'}
function fromStudio(list) {
  return list.map((c, k) => {
    // checks the table does not place get a fixed spot from their id, so the form never depends on list order
    const h = [...String(c.id)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7)
    const [x, y, z] = AXES[c.id] || [(h % 97) / 96, ((h >> 7) % 97) / 96, ((h >> 14) % 97) / 96]
    return {id: c.id, label: c.name, status: STATUS[c.status] || 'missing', x, y, z,
      sx: .08 + .05 * ((k * 7) % 5) / 4, sy: .07 + .06 * ((k * 3) % 5) / 4, sz: .07 + .05 * ((k * 11) % 5) / 4, w: c.id === 'record' ? 1.2 : 1}
  })
}
// drop-in for ETE_ASSEMBLY.mount: the Intent view becomes the tensor form on its own WebGL canvas;
// the Topos view keeps the existing drawing on the original canvas
function stage(cv, onPick) {
  const old = typeof ETE_ASSEMBLY !== 'undefined' ? ETE_ASSEMBLY.mount(cv, onPick) : null
  const gl = document.createElement('canvas')
  gl.id = 'tshell'; gl.hidden = true
  gl.setAttribute('aria-label', 'Intent form: each check adds one tensor term. Drag to turn; select a part to inspect its check.')
  cv.after(gl)
  let t = null, list = [], key = '', cur = []
  // the mathematics beside the form: the field, its terms, and the field evaluated under the cursor
  const math = document.createElement('div'); math.className = 'tmath'; math.hidden = true; cv.parentElement.appendChild(math)
  const f2 = (v) => v.toFixed(2), f3 = (v) => v.toFixed(3)
  const terms = () => cur.map((c, k) => { const t = termsOf([c])[0]; return {k: k + 1, c, w: t.w} })
  function head(at) {
    const rank = cur.filter((c) => (c.w ?? 1) !== 0).length
    const rows = terms().map(({k, c, w}) => `<tr class="${c.status}"><td>${k}</td><td>${c.label || c.id}</td><td>${w > 0 ? '+' : ''}${f2(w)}</td><td>(${f2(c.x)}, ${f2(c.y)}, ${f2(c.z)})</td><td>(${f2(c.sx)}, ${f2(c.sy)}, ${f2(c.sz)})</td></tr>`).join('')
    let hov = '<p class="tm-h">Point at the form to evaluate F there.</p>'
    if (at) {
      const sum = at.terms.reduce((a, b) => a + b, 0) / (at.peak || 1)
      const top = at.terms.map((v, i) => [v / (at.peak || 1), i]).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).slice(0, 3)
      hov = `<p class="tm-h">p = (${f2(sq(at.x))}, ${f2(sq(at.y))}, ${f2(sq(at.z))}) &nbsp; F(p)/max F = ${f3(sum)} ≈ τ = ${TAU}</p>
        <p class="tm-h">${top.map(([v, i]) => `${v >= 0 ? '+' : '−'}${f3(Math.abs(v))} · ${at.checks[i].label || at.checks[i].id}`).join('<br>')}</p>`
    }
    math.innerHTML = `<p class="tm-f">F(x,y,z) = Σ<sub>k=1</sub><sup>K</sup> w<sub>k</sub> a<sub>k</sub>(x) b<sub>k</sub>(y) c<sub>k</sub>(z)</p>
      <p class="tm-f">a<sub>k</sub>(x) = exp(−(x−μ<sub>k</sub>)² / 2σ<sub>k</sub>²), likewise b, c &nbsp; form: {F = τ·max F}</p>
      <p>Rank K ≤ ${rank} (CP). w = +1 verified or flagged, −0.6 missing (a dent). Grid ${N}³, marching tetrahedra.</p>
      ${hov}
      <details><summary>Terms (μ, σ in check coordinates)</summary><table><tr><th>k</th><th>check</th><th>w</th><th>μ</th><th>σ</th></tr>${rows}</table></details>`
  }
  // inverse of squeeze: grid coordinate back to check coordinate 0..1
  const sq = (g) => Math.max(0, Math.min(1, (g - LO) / (HI - LO)))
  let raf2 = 0, pending = null
  const hover = (at) => { pending = at; if (!raf2) raf2 = requestAnimationFrame(() => { raf2 = 0; head(pending) }) }
  return {
    set(l, shape, values, selection = null) {
      if (shape === 'topos' || typeof THREE === 'undefined') {
        gl.hidden = true; cv.hidden = false; math.hidden = true; if (t) t.stop()
        if (old) old.set(l, shape, values, selection)
        return
      }
      if (old) old.stop()
      cv.hidden = true; gl.hidden = false; math.hidden = false
      if (!t) t = mount(gl, {onPick: (c) => { if (c) onPick(list.findIndex((x) => x.id === c.id)) }, onHover: hover})
      list = l
      const k = l.map((c) => c.id + ':' + c.status).join('|')
      t.resume()
      if (k !== key) { const first = !key; key = k; cur = fromStudio(l); t.set(cur); head(null); if (first) t.assemble() }
      t.select(selection == null || !l[selection] ? null : l[selection].id)
    },
    restart() { if (t && !gl.hidden) t.assemble(); else if (old) old.restart() },
    stop() { if (t) t.stop(); if (old) old.stop() },
  }
}

const api = {mount, stage, fromStudio, field, surface, shares, termsOf, N, TAU}
if (typeof window !== 'undefined') window.ETE_TENSOR = api
return api
})()
if (typeof module !== 'undefined') module.exports = ETE_TENSOR
