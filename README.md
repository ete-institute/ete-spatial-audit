# ÉTÈ Spatial · Site safety audit

**What it does:** it checks every machine on a site (robots, trucks, boats, drones) against the site's rules, which are drawn as shapes on the map. For every moment it says whether each machine is clear, needs a warning or must stop, and why. Every answer is written to a signed file that anyone can check later.

It runs in a browser. Nothing is installed, nothing is sent to a server, and every example is labelled as real or synthetic.

## Try it (2 minutes)

| Open | You see |
|---|---|
| [Site safety monitor](https://ete-institute.github.io/ete-spatial-audit/) | A container terminal. Press **Next alarm**, then click a machine to read why it was stopped. |
| [The 30-second gap](https://ete-institute.github.io/ete-spatial-audit/#site=mine-gap&time=53) | A haul truck goes silent. The dashed circle is everywhere it could have driven since its last position, and it reaches a keep-out zone. |
| [Agent runs](https://ete-institute.github.io/ete-spatial-audit/agent-run.html#sample) | The same checks on a computer-use agent's log (NVIDIA NOCA), with a synthetic sample run. |
| [Nuclear power in ports](https://ete-institute.github.io/ete-spatial-audit/nuclear-ports/) | Research map: reactor sites and their distance to ports, the fuel and component supply chain, financing models, port energy demand and the ÉTÈ market for nuclear-port sites. |
| [3D research studio](https://ete-institute.github.io/ete-spatial-audit/studio.html) | Engineers' and researchers' view: 3D scenes, intent analysis, cryptography, safety layers. |

Offline: open `dist/index.html` in a browser. There is no build step.

## How to read the monitor

| Shown as | Code in files | Meaning | What the machine should do |
|---|---|---|---|
| Clear | `PASS` | Outside every rule's warning band | Continue |
| Warning | `ESCALATE` | Inside a warning band | Slow down; a named supervisor decides |
| Stop | `BLOCK` | Over a rule's line | Stop before the line |
| No data | `UNKNOWN` | No position, so no rule can be checked | Treat as unsafe. **Never counted as clear.** |

## How it works: three steps, each with stated maths

**1 · Rules become shapes.** Each rule is a polygon prism on the site grid, in metres: a keep-out zone, a stay-inside zone, or a hazard that grows over time. It has a setback *d* and a warning band *b*, and it records where it comes from: law, a site document, or "assumed, to confirm".

**2 · Every position gets a margin.** For machine radius *r* at point *x*, with *sd(x)* the signed distance to the zone's edge:

```
margin  c = sd(x) − r − d          (keep-out; for stay-inside, −sd(x) − r − d)
verdict   BLOCK if c < 0,  ESCALATE if c < b,  PASS otherwise,  UNKNOWN if c cannot be computed
```

The worst verdict over all rules wins. Distances do not change if the whole site is moved or rotated.

**While a machine is silent:** it can be no further than *R = 1.25 × its fastest observed speed × time since the last fix* from that fix. If the circle of radius *R* touches a keep-out zone, the monitor names the zone. When the next fix *b* arrives after fix *a*, every point it could have passed satisfies *|p − a| + |p − b| ≤ R*, an ellipse.

**3 · Every verdict is sealed.** Each record is hashed with a salt (SHA-256). The hashes go into a Merkle tree and into a chain in which each link hashes the one before, so the last link pins every decision in order. The root, the last link and the rule-pack hash are signed with ECDSA P-256. **Check an evidence file** recomputes all of it. Records never include raw positions.

A key made in the browser only shows that a file is unchanged since it was signed. To catch a file that was edited and then signed again, a separate party (such as the port authority) keeps witness copies of the chain. See [Evidence](docs/REFERENCE.md#evidence).

## What is real and what is not

- **Real places:** Port of Barcelona, Lüderitz (Namibia) and the lunar south pole use real coordinates and openly licensed imagery (credits on the map and in [Maps](docs/REFERENCE.md#maps)).
- **Synthetic:** the machines' tracks at every site; the terminal, building site, data centre and mine layouts; the NOCA sample run.
- **Illustrative:** rule distances and citations are examples to confirm with each site. Each one is tagged.
- **Not done here:** the app does not command equipment, decide legal compliance or read an AI's internal reasoning. It is a read-only review tool.

## Repository map

| Path | What it is |
|---|---|
| `dist/index.html`, `console.js`, `console.css` | Site safety monitor (front page) |
| `dist/engine.js` | **The one verdict engine**: sites, rules, margin and verdict, evidence, import. Used by every page and by the tests |
| `dist/audit-core.js` | Silent-machine reach, decision chain, witness copies, intent scores |
| `dist/agent-run.html`, `agent-run.js`, `samples/` | Agent-run page (NVIDIA NOCA event logs) |
| `dist/studio.html`, `studio.js`, `app.css` | 3D research studio |
| `dist/tensor-shell.js`, `intent.js`, `assembly.js`, `layers-framework.js`, `port-node.js` | Studio views: intent form, safety layers, Barcelona port node |
| `dist/basemaps.js`, `relief.js`, `vendor/` | Bundled map imagery, terrain and three.js (built by `tools/`) |
| `test.mjs` | Checks for the engine, evidence, import, intent and agent runs. No browser needed |
| `package.mjs` | Builds a single-file offline copy and a ZIP |
| `dist/nuclear-ports/` | Research page on nuclear power in ports; data licences in its `DATA-LICENSE.md` |
| `docs/REFERENCE.md` | Everything in more detail |

## Check it yourself

```sh
node test.mjs        # Node 24; every check prints "Passed …"
```

Then open `dist/index.html`, press **Report › Download signed evidence**, change one `"verdict"` in the file from `PASS` to `BLOCK`, and use **Check an evidence file**: it fails.

## Import your own site

Use **Load your site** in the monitor: a GeoJSON of zones and a CSV of positions (`t,agent,type,x,y,…` or `lon,lat`). Templates download from the dialog. Formats and coordinate systems: [Importing a run](docs/REFERENCE.md#importing-a-run). Files stay in the browser.

## Publishing

`main` holds the source. The `gh-pages` branch holds a copy of `dist`, which is the live site. Run `node test.mjs` first. See [Publishing](docs/REFERENCE.md#publishing).

ÉTÈ SPATIAL LTD · Company No. 17556437
