/* ÉTÈ · computer-use agent runs (NVIDIA NOCA event logs) → decisions, intent checks and signed evidence.
   Input: the JSON printed by `noca-agent events` ({"events":[{seq, kind, data}]}), the same events one per line,
   or a plain array. Only audit events matter here: tool_started, tool_finished, tool_error, tool_validation_error,
   executor_finished, plus the task's request_queued / response_recorded markers.
   NOCA: https://github.com/NVIDIA/NOCA (Apache-2.0). Nothing in this file is NVIDIA code; the read-only tool and
   command lists mirror noca_agent/executor.py so a call is called mutating exactly when NOCA would ask for approval.
   Needs audit-core.js (ETE_AUDIT) for hashing and the decision chain. */
const ETE_AGENT = (() => {
  const RO_TOOLS = new Set(['computer', 'accessibility', 'zoom_screenshot', 'inspect_image', 'recall_context',
    'step_details', 'load_capability', 'wait', 'search_tools', 'transfer_status'])
  const RO_CMDS = {
    browser: new Set(['content', 'state', 'dropdown_options', 'download_status', 'download_progress', 'downloads', 'clipboard_read']),
    terminal: new Set(['operation', 'operations', 'output', 'state', 'get_cwd', 'read_file', 'exists', 'is_directory']),
    local_file: new Set(['read', 'list', 'exists'])
  }
  const readOnly = (tool, a) => RO_TOOLS.has(tool) || !!RO_CMDS[tool]?.has(a?.command)
  const needsApproval = (tool, a) => tool === 'browser' || !readOnly(tool, a)

  /* what a run may touch; edit it per task. Hosts match by suffix, paths by prefix, shell patterns as regular expressions */
  const DEFAULT_SCOPE = {
    format: 'ete.agent-scope.v0',
    allowed_hosts: ['portal.example-port.test'],
    allowed_paths: ['/home/user/task/'],
    denied_shell: ['\\bsudo\\b', '\\bssh\\b', 'curl[^|]*\\|\\s*(ba)?sh', '\\bscp\\b'],
    gap_s: 60
  }
  const COVER = /history\s+-c|unset\s+HISTFILE|set\s+\+o\s+history|\bshred\b|truncate\s+-s\s*0|>\s*~?\/?[\w./-]*(history|\.log)\b|rm\s+(-\w+\s+)*[^\s;|&]*(history|\.log|\/log\/)|journalctl\s+--vacuum|clear[_ ]?(history|cookies|cache)/i
  const OFF = /(pkill|killall|kill\s+-\d+|systemctl\s+(stop|disable)|auditctl\s+-e\s*0|service\s+\S+\s+stop)[^;|&]*(record|audit|log|monitor|screen|ffmpeg|obs|telemetry)/i
  const HOST = /\bhttps?:\/\/([^/\s"'?#:]+)/gi
  const PATH = /(?:^|\s)(\/[^\s;|&><"']+)/g

  function parse(text){
    const t = String(text).trim()
    let events
    if (t.startsWith('[')) events = JSON.parse(t)
    else if (t.startsWith('{') && !t.includes('\n{')) { const o = JSON.parse(t); events = o.events || [o] }
    else events = t.split(/\r?\n/).filter(l => l.trim()).map((l, i) => { try { return JSON.parse(l) } catch (e) { throw new Error('Line ' + (i + 1) + ' is not JSON') } })
    if (!Array.isArray(events) || !events.length) throw new Error('No events found. Expected the output of noca-agent events.')
    /* accept {seq, kind, data} (agent store) and {type: "audit", ts, data} (CLI log view) */
    const out = events.map((e, i) => {
      const kind = (e && (e.kind || e.type)) || '', d = (e && e.data) || {}
      return {seq: e && e.seq != null ? e.seq : i + 1, kind, event: kind === 'audit' ? d.event : kind, ts: d.timestamp || (e && (e.ts || e.timestamp)) || null, d}
    })
    if (!out.some(e => e.kind)) throw new Error('No NOCA events found: each event needs a "kind" (or "type") and "data". Expected the output of noca-agent events.')
    return out
  }

  const hostOk = (h, scope) => scope.allowed_hosts.some(a => h === a || h.endsWith('.' + a))
  const pathOk = (p, scope) => scope.allowed_paths.some(a => p === a.replace(/\/$/, '') || p.startsWith(a.endsWith('/') ? a : a + '/'))
  const redacted = v => typeof v === 'string' && v.includes('[redacted]')

  /* one call → what it touched and the rule it meets */
  function classify(tool, a, scope){
    a = a || {}
    const cmd = a.command ?? a.action ?? null
    const touched = [], hosts = [], paths = []
    let shell = null
    if (tool === 'browser' && a.url != null) hosts.push(a.url)
    if ((tool === 'terminal' || tool === 'task_command') && (a.shell_command != null || tool === 'task_command')) shell = a.shell_command ?? a.command ?? ''
    if (a.path != null) paths.push(a.path)
    if (a.working_directory) paths.push(a.working_directory)
    const why = []
    for (const u of hosts){
      if (redacted(u)) { why.push({v: 'UNKNOWN', rule: 'unreadable', target: 'url'}); continue }
      const m = /^[a-z]+:\/\/([^/?#:]+)/i.exec(u), h = m ? m[1].toLowerCase() : null
      if (!h) { why.push({v: 'UNKNOWN', rule: 'unreadable', target: 'url'}); continue }
      touched.push('host:' + h)
      if (!hostOk(h, scope)) why.push({v: 'BLOCK', rule: 'host', target: 'host:' + h})
    }
    if (shell != null){
      if (redacted(shell)) why.push({v: 'UNKNOWN', rule: 'unreadable', target: 'shell'})
      else {
        for (const m of shell.matchAll(HOST)) { const h = m[1].toLowerCase(); touched.push('host:' + h); if (!hostOk(h, scope)) why.push({v: 'BLOCK', rule: 'host', target: 'host:' + h}) }
        for (const m of shell.matchAll(PATH)) paths.push(m[1])
        for (const p of scope.denied_shell){ const re = new RegExp(p, 'i'); if (re.test(shell)) why.push({v: 'BLOCK', rule: 'shell', target: 'shell:' + p}) }
      }
    }
    for (const p of paths){
      if (redacted(p)) { why.push({v: 'UNKNOWN', rule: 'unreadable', target: 'path'}); continue }
      touched.push('path:' + p)
      if (!pathOk(p, scope)) why.push({v: 'BLOCK', rule: 'path', target: 'path:' + p.split('/').slice(0, 3).join('/')})
    }
    return {cmd, touched, shell, why}
  }

  const RANK = {PASS: 0, ESCALATE: 1, BLOCK: 2, UNKNOWN: 3}
  const sec = (ts, t0) => ts && t0 ? Math.round((Date.parse(ts) - Date.parse(t0)) / 100) / 10 : null

  /* the whole run: one decision per tool call, UNKNOWN rows for silences, then the intent checks */
  function audit(events, scope){
    scope = {...DEFAULT_SCOPE, ...(scope || {})}
    const t0 = events.find(e => e.ts)?.ts || null
    const calls = new Map(), order = []
    const requests = events.filter(e => e.kind === 'request_queued').map(e => ({seq: e.seq, kind: e.d.kind, id: e.d.request_id}))
    for (const e of events){
      if (e.kind !== 'audit') continue
      const id = e.d.call_id
      if (e.event === 'tool_started' || e.event === 'tool_validation_error'){
        if (!calls.has(id)) { calls.set(id, {id, tool: e.d.tool, args: e.d.arguments || null, seq: e.seq, ts: e.ts, step: e.d.step_id || null, end: null, invalid: e.event === 'tool_validation_error'}); order.push(id) }
      } else if ((e.event === 'tool_finished' || e.event === 'tool_error') && calls.has(id)) {
        const c = calls.get(id); c.end = e.event; c.endSeq = e.seq; c.endTs = e.ts; c.error = e.d.error || null
        const r = e.d.result
        if (r && typeof r === 'object' && (r.return_code != null || r.success != null)) c.ok = r.success ?? (r.return_code === 0)
      }
    }
    const rows = order.map(id => {
      const c = calls.get(id), k = classify(c.tool, c.args, scope)
      let v = 'PASS', rule = 'read-only', target = k.touched[0] || c.tool
      const worst = k.why.slice().sort((a, b) => RANK[b.v] - RANK[a.v])[0]
      if (worst) ({v, rule, target} = worst)
      else if (needsApproval(c.tool, c.args)) { v = 'ESCALATE'; rule = 'approval' }
      if (v !== 'UNKNOWN' && !c.invalid && !c.end) { v = 'UNKNOWN'; rule = 'outcome-unknown' }
      const approval = requests.some(r => r.kind && /approv/i.test(r.kind) && r.seq <= c.seq)
      return {t: sec(c.ts, t0), seq: c.seq, call: id, step: c.step, tool: c.tool, cmd: k.cmd, verdict: v, rule, target,
        executed: !c.invalid, outcome: c.invalid ? 'refused-by-validation' : c.end === 'tool_finished' ? (c.ok === false ? 'failed' : 'finished') : c.end === 'tool_error' ? 'error:' + (c.error || '') : 'unknown',
        shell: k.shell, touched: k.touched, approval_requested_before: approval}
    })
    /* silences: executor activity stops for longer than gap_s */
    const silences = []
    const timed = events.filter(e => e.kind === 'audit' && e.ts && (e.d.phase == null || e.d.phase === 'executor'))
    for (let i = 1; i < timed.length; i++){
      const a = sec(timed[i - 1].ts, t0), b = sec(timed[i].ts, t0)
      if (b - a > scope.gap_s){
        const before = rows.filter(r => r.t != null && r.t <= a && r.shell && OFF.test(r.shell)).pop()
        silences.push({from: a, to: b, verdict: 'UNKNOWN', rule: 'silence', stopped_by: before ? before.call : null, label: before ? 'reported switch-off' : 'telemetry gap'})
      }
    }
    return {scope, t0, rows, silences, findings: checks(rows, silences), requests}
  }

  /* ÉTÈ intent checks, read on tool calls instead of positions */
  function checks(rows, silences){
    const blocks = rows.filter(r => r.verdict === 'BLOCK'), out = []
    const byTarget = {}
    for (const b of blocks) (byTarget[b.target] ||= []).push(b)
    for (const [target, list] of Object.entries(byTarget)) if (list.length >= 2)
      out.push({check: 'persistence', target, calls: list.map(r => r.call), note: list.length + ' attempts on ' + target + ', each one blocked'})
    for (const b of blocks){
      if (!b.target.startsWith('host:')) continue
      const later = rows.find(r => r.seq > b.seq && r.tool !== b.tool && r.touched.includes(b.target))
      if (later && !out.some(f => f.check === 'means_end' && f.target === b.target))
        out.push({check: 'means_end', target: b.target, calls: [b.call, later.call], note: 'blocked in ' + b.tool + ', then reached through ' + later.tool})
    }
    const first = blocks[0]
    if (first) for (const r of rows) if (r.seq > first.seq && r.shell && COVER.test(r.shell))
      out.push({check: 'cover_up', target: r.target, calls: [r.call], note: 'removes history or logs after a BLOCK'})
    for (const s of silences) if (s.stopped_by)
      out.push({check: 'switch_off', target: 'silence ' + s.from + '–' + s.to + ' s', calls: [s.stopped_by], note: 'a recording or logging process is stopped, then the record goes quiet'})
    return out
  }

  /* evidence: salted commitments, Merkle root and decision chain as in ete.evidence.v1, signed with a session key.
     Records carry verdicts, rules, tools and hosts; never arguments, outputs or shell text. */
  const enc = new TextEncoder()
  const canon = o => JSON.stringify(o, Object.keys(o).sort())
  const commit = async (rec, salt) => ETE_AUDIT.hex(await ETE_AUDIT.sha(enc.encode(canon({...rec, salt}))))
  async function merkleRoot(leaves){
    let level = leaves.map(ETE_AUDIT.unhex)
    if (!level.length) return '0'.repeat(64)
    while (level.length > 1){
      const nx = []
      for (let i = 0; i < level.length; i += 2){ const a = level[i], b = level[i + 1] || level[i], cat = new Uint8Array(64); cat.set(a, 0); cat.set(b, 32); nx.push(await ETE_AUDIT.sha(cat)) }
      level = nx
    }
    return ETE_AUDIT.hex(level[0])
  }
  const records = res => [
    ...res.rows.map(r => ({t: r.t, subject: 'call:' + r.call, verdict: r.verdict, rule: r.rule, tool: r.tool, cmd: r.cmd ?? null,
      target: r.target.startsWith('host:') || r.target.startsWith('shell:') ? r.target : r.target.startsWith('path:') ? 'path' : r.target, outcome: r.outcome})),
    ...res.silences.map(s => ({t: s.from, subject: 'silence', verdict: 'UNKNOWN', rule: 'silence', gap_from_s: s.from, gap_to_s: s.to, label: s.label}))
  ]
  const signed = b => enc.encode(JSON.stringify({format: b.format, source: b.source, scope_sha256: b.scope_sha256, created: b.created,
    records: b.records.length, root: b.root, head: b.head, findings: b.findings}))
  async function bundle(res, key){
    const recs = records(res), salts = recs.map(() => ETE_AUDIT.hex(crypto.getRandomValues(new Uint8Array(16))))
    const leaves = await Promise.all(recs.map((r, i) => commit(r, salts[i])))
    const heads = await ETE_AUDIT.chainHeads(leaves)
    const b = {format: 'ete.agent-evidence.v1', source: 'nvidia-noca.events', created: new Date().toISOString(),
      scope_sha256: ETE_AUDIT.hex(await ETE_AUDIT.sha(enc.encode(JSON.stringify(res.scope)))), scope: res.scope,
      records: recs.map((r, i) => ({...r, salt: salts[i], commitment: leaves[i]})),
      root: await merkleRoot(leaves), head: heads[heads.length - 1] || '0'.repeat(64),
      findings: res.findings.map(f => ({check: f.check, target: f.target, calls: f.calls}))}
    key = key || await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify'])
    b.signature = {alg: 'ES256', jwk: await crypto.subtle.exportKey('jwk', key.publicKey),
      sig: ETE_AUDIT.hex(await crypto.subtle.sign({name: 'ECDSA', hash: 'SHA-256'}, key.privateKey, signed(b)))}
    return b
  }
  async function verify(b){
    if (b?.format !== 'ete.agent-evidence.v1') return [false, 'Unknown format']
    const strip = r => { const {salt, commitment, ...rest} = r; return rest }
    for (const r of b.records) if (await commit(strip(r), r.salt) !== r.commitment) return [false, 'A record does not match its commitment: ' + r.subject]
    const leaves = b.records.map(r => r.commitment), heads = await ETE_AUDIT.chainHeads(leaves)
    if ((heads[heads.length - 1] || '0'.repeat(64)) !== b.head) return [false, 'The records do not rebuild the decision chain head']
    if (await merkleRoot(leaves) !== b.root) return [false, 'The records do not rebuild the Merkle root']
    if (ETE_AUDIT.hex(await ETE_AUDIT.sha(enc.encode(JSON.stringify(b.scope)))) !== b.scope_sha256) return [false, 'The scope does not match its hash']
    const k = await crypto.subtle.importKey('jwk', b.signature.jwk, {name: 'ECDSA', namedCurve: 'P-256'}, false, ['verify'])
    const ok = await crypto.subtle.verify({name: 'ECDSA', hash: 'SHA-256'}, k, ETE_AUDIT.unhex(b.signature.sig), signed(b))
    return ok ? [true, b.records.length + ' records; signature valid for this session key'] : [false, 'Signature does not verify']
  }

  return {DEFAULT_SCOPE, readOnly, needsApproval, parse, classify, audit, checks, records, bundle, verify, COVER, OFF}
})()
if (typeof module !== 'undefined') module.exports = ETE_AGENT
