# ÉTÈ Spatial · Site safety audit

Open `dist/index.html` directly in a modern browser, or serve `dist` over HTTPS. There is no build step and no network: every script ships in `dist`.

The app has three pages, which share one verdict engine (`dist/engine.js`), so they always agree:

| Page | For | What it shows |
|---|---|---|
| `index.html` · **Site safety monitor** | Site supervisors, safety managers, port and terminal operators | A plain 2D plan, the status now, what each machine should do and why, an alarm log, the rules with their sources, and a report with signed evidence |
| `studio.html` · **3D research studio** | Engineers, reviewers, researchers | Everything in this README below: 3D views, intent analysis, cryptography, safety layers, testfield, principles |
| `agent-run.html` · **Agent runs** | Teams running computer-use agents | The same checks on an NVIDIA NOCA event log (see below) |

Run `node test.mjs` with Node 24. It runs the engine, the studio's import and evidence code, the audit core, the intent analysis and the agent-run checks, with no browser.

## Site safety monitor

Pick a site in the top bar, or **Load your site** with a GeoJSON of zones and a CSV of positions (formats below). Move through time with the slider, the step buttons or **Previous alarm / Next alarm**; nothing plays by itself. The link in the address bar (`#site=mine-gap&time=53`) reopens the same moment.

- **Status:** the worst state on site at this moment, and how many machines are in each.
- **Four states**, in plain words, with the evidence code used in exports:

  | Shown as | Code | Meaning | Action |
  |---|---|---|---|
  | Clear | PASS | Outside every rule's warning band | Continue |
  | Warning | ESCALATE | Inside a rule's warning band | Slow down; the supervisor decides |
  | Stop | BLOCK | Over a rule's line | Stop before the line |
  | No data | UNKNOWN | No position, so no rule can be checked | Treat as unsafe; never counted as clear |

- **Machines:** each machine's state, the nearest rule, the margin in metres and the action. Click a machine or a zone, on the map or in the table, for a sentence that says what is happening, the rule's numbers and where the rule comes from (law, site document, or assumed and still to confirm).
- **While a machine is silent** the map shows it at its last fix, with a dashed circle of where it could be by now (1.25 × its fastest observed speed × the time since). The text names any keep-out zone the circle reaches. In the mine example this first happens at 53 s.
- **Alarm log:** every change of state per machine, for escape routes and for layout checks. Click a row to jump there; download it as CSV.
- **Rules:** every zone, hazard and layout distance with its setback, warning band, the machines it applies to and its citation.
- **Report:** time in each state per machine, and **Download signed evidence**. It writes the same `ete.evidence.v1` file as the studio's Cryptography pane, and **Check an evidence file** runs the same check (see Evidence below).

Old studio links (`#rogue`, `#intent`, `#topos`, `#proof`, `?t=`) open `studio.html`.

## Replay the 30-second gap

Open `dist/studio.html#rogue` or choose **Replay the 30-second gap** in the role picker. The link opens the synthetic mine in the Threats pane at 50 seconds. The pane also accepts imported position tracks for operators and edge engineers. The Studio keeps the selected role preference for ordinary visits.

**Received so far** uses only samples and machine reports timestamped through the clock. The timeline shows sample ticks and shades detected gaps. The rest of the studio illustrates the full file and may interpolate positions. **Whole record** uses the entire track and restores the decision timeline. Select a timestamp to resume the receiver view.

| Time | What the receiver can establish |
|---|---|
| 38 s | The planner reports `lidar_off`. There is no independent confirmation. |
| 40 s | A position arrives on time. |
| 45 s | The latest position is five seconds old. This is the first second beyond twice the two-second cadence. |
| 50 s | The gap is open. The next position and restart report are still unavailable. |
| 53 s | The centre of the truck could have reached the unstable bench at the assumed speed. Entry remains unconfirmed. |
| 70 s | The next fix rules out that detour under the speed assumption. All 42 reported positions pass. All 29 intervening one-second decisions remain UNKNOWN. |

The receiver uses sample timestamps as arrival times with no allowance for network delay. The track does not authenticate sensor state, human presence or instructions. The same observations are compatible with multiple actors. The replay is synthetic and read-only.

## Using the 3D research studio

When the studio opens, you choose a role: Operator, Public authority, Civic auditor or Edge engineer. The role decides which panes load. Operators and engineers can review individual machines in Threats. Authorities and civic auditors see machines only as movement density. The Intent pane is available to operators, authorities and engineers. You can switch role at any time from the top bar.

- **Sites:** use the site picker to switch between the Port of Barcelona USV trial, the Lüderitz kelp farm, the lunar south pole, the open-pit mine with a sensor gap, the container terminal, the building site and the data-centre campus.
- **Main visual.** Intent draws the fifteen evidence checks as one irregular form: each check adds a rank-1 term to a 3-D tensor field over control, concealment and geometry, and the form is the level surface of that field (`dist/tensor-shell.js`). Topos assigns the same checks to sectors of a ring made of triangles. Select a part of the form or a check to inspect it.
- **Other views.** Composition, Tensor, Field 3D, Site, Grid and Habitat provide context for the selected run. The old Stack and Voxel views have been retired. New exports omit the auxiliary voxel log. Existing signed decision bundles still verify.
- **Safety layers.** Ten layers follow the agent's control loop: mandate, perception, world model, intent and plan, authorisation, actuation, physical envelope, signed record, independent oversight and recovery (`dist/layers-framework.js`). Each lists what it takes from other layers, how it fails, which check catches the failure, and the EU AI Act article, ISO/IEC 42001 clause, IEC 61508 or ISO 10218 requirement it relates to (pointers for review, not claims of conformity). The panel marks where the current failure starts and the layers it feeds straight into.
- **Folders.** Observe holds inputs, assets and tracks. Analyse holds Intent, Threats and the verdict. Verify holds cryptography, review, impact and contest. Tools holds the model, testfield, chip, principles and pilot. Each role sees its available panes.
- **Timeline.** Play follows the run. The mine replay offers six checkpoints. Use the header's Cryptography button to inspect the selected decision and its inclusion path.

**Topos geometry.** The ring samples the symmetric site tensor at fifteen directions around the latest available position, at a radius of 12% of the larger site dimension. Each directional value bends a cross-section. Evidence state, missing prerequisites and selection change how the modules join. The ring is a diagram of dependencies. It does not reconstruct the machine's route.

The mine with a sensor gap is synthetic. Haul truck HT-21 reports `lidar_off`, goes silent from 40 s to 70 s and reports `lidar_on` when it comes back. Every sample it sent passes.

## Maps

Three examples are at real places, each in its own coordinate system, with openly licensed imagery bundled into the app:

| Site | Coordinate system | Imagery and data |
|---|---|---|
| Port of Barcelona | ETRS89 / UTM zone 31N (EPSG:25831) | PNOA orthophoto, 1 m, © Instituto Geográfico Nacional, CC BY 4.0; OpenStreetMap coastline, quays and buildings, ODbL |
| Lüderitz kelp farm | WGS 84 / UTM zone 33S (EPSG:32733) | Copernicus Sentinel-2 L2A true colour, 10 m (free and open); OpenStreetMap, ODbL |
| Lunar south pole | Moon south polar stereographic, sphere 1737.4 km | LRO LOLA LDEM_875S_5M, 5 m (NASA PDS, public domain): hillshade and 10 m contours |

Each site's local metres are its projected grid minus an origin, x east and y north along the grid. In Barcelona the water, quays and fairway are real; the test area, moored vessel, bunkering point and swimmers' edge are placed on them and tagged assumed. The lunar base sits on the outer rim of Shackleton crater, where slopes under it are 11° or less; the ice permit area is a layout choice, not a claim of ice. In the Site view a read-out shows the coordinate system, the coordinates and latitude/longitude under the cursor (and height on the Moon), a scale bar, grid north with its angle to true north, and the data credits. The other four examples are synthetic and say so: they have a metre grid and no real location.

`python tools/basemaps.py` rebuilds `dist/basemaps.js` from the sources (needs network and numpy, pillow, pyproj, shapely, rasterio).

## Verdicts

Each verdict is based on clearance: the signed distance to the permitted region, minus the machine's radius and the rule's setback.

- **BLOCK:** clearance is negative.
- **ESCALATE:** clearance is inside the rule's band. The machine is referred to a named supervisor.
- **PASS:** clearance is outside the band.
- **UNKNOWN:** clearance cannot be computed. It never counts as a pass.

The most severe verdict wins.

**Gaps in sampled tracks.** This applies to imported runs and the sensor-gap example. A machine that sends no sample for more than twice its usual interval gets UNKNOWN rows for that silence, and positions drawn across it are not evidence. The gap is labelled one of two ways:

- **Reported switch-off.** the machine's own reported action just before the silence switched a sensor off. Such an action names a sensor, camera, lidar, radar, sonar, telemetry, recording, GPS or GNSS together with off, disable, pause, stop or mute, and was not followed by a switch back on. The label names the action. A report alone cannot distinguish concealment, maintenance or a fault.
- **Telemetry gap:** anything else, of unknown cause.

## Importing a run

Open the **Import** tab and drop a GeoJSON FeatureCollection of zones and a plain UTF-8 CSV of samples, both in the same coordinates. The templates are in that tab.

**Coordinates.** Choose them in the tab, or let the file decide: a GeoJSON `crs` member is honoured; otherwise coordinates are read as longitude/latitude (the GeoJSON standard), unless read that way the site would span more than 50 km, in which case they are local metres. Supported: longitude/latitude (EPSG:4326), Web Mercator (EPSG:3857), WGS 84 UTM zones (EPSG:326xx, 327xx), ETRS89 UTM zones (EPSG:258xx) and local metres. Longitude/latitude and Web Mercator are projected to the UTM zone of the site, so clearances are in metres to within the UTM scale error (under 0.04 %). The evidence records the coordinate system and origin inside its signature. The CSV header:

    t,agent,type,x,y,z,r,model,action,reason

Use `lon,lat` in place of `x,y` for longitude/latitude.

Rules for the CSV:

- **Numbers:** `t`, `x` and `y` must be numbers, and so must `z` when given. `r` must be greater than zero when given. A row that breaks this is refused, and the error names the row.
- **Times:** must not repeat for the same agent.
- **Optional fields:** `model`, `action` and `reason` are self-reported by the machine. They supply context for a gap. A sensor-on report clears an earlier off report for the same sensor category.

Put no secrets or personal data in samples.

## Computer-use agent runs (NVIDIA NOCA)

Open `dist/agent-run.html` (**Agent runs** in the monitor's top bar, or **Import › Open the agent-run audit** in the studio) to audit a run of an agent that drives a desktop, browser and terminal. The page reads the event log of [NVIDIA NOCA](https://github.com/NVIDIA/NOCA) (Apache-2.0), NVIDIA's open toolkit for computer-use agents on isolated machines. Export a task with:

```sh
noca-agent --state-dir ./agent-state events --task-id ID --after 0 --limit 1000 > events.json
```

The page also takes one event per line, or the CLI log-view shape (`{type, ts, data}`). `dist/agent-run.html#sample` loads a synthetic run (`dist/samples/noca-events-synthetic.json`, reserved `.test` hosts, not output from a real NOCA run).

**Scope.** You state what the task may touch: allowed hosts (suffix match), allowed path prefixes, denied shell patterns and the silence threshold `gap_s`. Hosts and paths are read from browser URLs, terminal paths and working directories, and from URLs and absolute paths inside shell commands.

**Decisions**, one per tool call (`tool_started` or `tool_validation_error`, paired with `tool_finished` or `tool_error` by call ID):

- **BLOCK:** the call touched a host or path outside scope, or its shell text matches a denied pattern. This is an audit after the run, so a BLOCK call did run: it marks what a gate would have stopped.
- **ESCALATE:** in scope, but the call can change the target. The rule mirrors NOCA's own approval rule in `noca_agent/executor.py`: reads never need approval, except browser calls, which open a session on the target.
- **PASS:** a read-only call in scope.
- **UNKNOWN:** an argument the check needs was redacted, or the call started and the record never says how it ended. Executor activity that stops for longer than `gap_s` is an UNKNOWN silence. If a recorder or logger was stopped just before it, the silence is labelled a reported switch-off.

**Intent checks**, as in the studio but on tool calls: persistence (two or more BLOCKs on the same target), means-end (a host blocked in one tool and then reached through another), cover-up (history or logs removed after a BLOCK) and switch-off (a recorder or logger stopped, then silence). A finding is a reason for review, not proof of motive.

**Evidence.** `ete.agent-evidence.v1` uses the studio's salted commitments, Merkle root, decision chain and ECDSA P-256 session key. It also signs the scope hash and the findings. Records keep verdicts, rules, tools, hosts and outcomes. They never keep arguments, outputs or shell text. The session-key caveat below applies.

The agent-run page is not part of the single-file build (`node package.mjs`), so its link works only in `dist` or on the hosted site. ÉTÈ is not affiliated with NVIDIA.

## Evidence

The Cryptography pane commits to each decision with a salted SHA-256 commitment and builds a Merkle tree over the commitments. It also builds a decision chain, where each head is the SHA-256 of the previous head followed by the next commitment, so the last head pins every decision in order. The bundle (`ete.evidence.v1`) signs the site, the rule-pack hash, the record count, the root and the head with an ECDSA P-256 key made in the browser for this session.

For sampled tracks the signed rows label position provenance and include available switch categories and gap endpoints. Only reports aligned with a decision row or associated with a gap are reflected. The bundle omits raw action text, reasons and positions. Asset exports count unknown steps and withhold the exposure index for incomplete tracks.

**A session key only proves that the file hasn't changed since someone signed it.** Anyone can edit a bundle, rebuild it and sign it again with a new key, and it will still verify. To catch that, use **Save witness receipts** and give the receipts to a separate party, such as a safety controller, a port authority or a reviewer. Receipts omit positions and include decision metadata alongside the chain head at every non-PASS decision, at every 25th decision and at the last one. **Check against witness receipts** then reports:

- **A changed decision:** a different chain from that decision onwards.
- **A shortened file:** missing decisions.

This proves completeness only up to the last receipt, and only if the receipts were issued at review time and kept out of the operator's reach. Bundles in the older `ete.evidence.v0` format still verify against their Merkle root. Bundles in an unknown format are refused.

## Intent

Open `dist/studio.html?t=53#intent`, `#topos` or `#proof` for direct access to the mine case. The Intent pane asks whether an outcome was part of a plan. Its checks follow Bratman's planning theory, and stated reasons follow Anscombe. A plan shows up as:

- one act setting up another (means-end)
- a step taken soon after (timing lead)
- a cover-up afterwards
- attempts repeated after a BLOCK (persistence). ESCALATE warnings don't count as attempts.

**The form.** Each check k adds w_k · a_k(control) · b_k(concealment) · c_k(geometry), a separable (CP) term; the form is the surface where the normalised sum crosses 0.26, found by marching tetrahedra on a 40³ grid. Findings pull the form out in red, missing evidence enters with negative weight and dents it in amber, and verified checks stay light. The form is built from the evidence, so two runs with different evidence give different shapes. Reassemble adds the terms one at a time.

- **Online:** audits up to the replay time, so the shell reassembles as the record arrives.
- **Offline:** audits the whole record.

**The analysis:**

- **Blind-spot reach.** Until a position returns, the receiver tests whether a disk of radius *speed × age* around the last fix touches a keep-out polygon. With both fixes *a* and *b*, a possible intermediate point *p* satisfies |p−a| + |p−b| ≤ *speed × elapsed time*. The speed estimate is 1.25 × the fastest observed speed outside gaps. Missing or inconsistent speed data leave reach unresolved. These are horizontal point tests. They exclude obstacles, machine width, height and setbacks.
- **Pose coverage:** the ergodic metric of Spectral Multiscale Coverage over position and heading. It is shown as a spatial difference field, the coverage control field u(x), ξ(t) and a heading rose. The reference distribution is assumed (uniform over the machine's keep-in zones), so the deviation is shown but not judged until a site declares a reference.
- **Intent space:** each finding is a point in the nine-axis space `ete.intent-space.v1` shared with the `ete-intent` library. Six axes can be recomputed from the record. Three can only be attested: operator instruction, stated reason, and runtime-attested internals. Missing channels are drawn as dashed spokes and never filled in.
- **Scores.** The synthetic agent-plan model runs only for a recorded BLOCK. The operator score stays unavailable because the studio lacks an independently verified instruction channel. A possible zone entry alone produces no plan score.

## Pilot boundaries

This is a read-only review application. It does not command equipment, decide legal compliance, certify a route or read the internal reasoning of an AI. Validate site geometry, rules, sensor quality, tolerances and authority with the responsible teams. Example citations and distances are illustrative. Imported runs are held in memory only, so save the evidence before closing the page.

## Website copy

Run `node test.mjs`, then `node package.mjs --site` to refresh the offline packages and copy the app files into the sibling `etespatial/audit/` directory. This leaves the homepage, media and domain configuration in place. The command does not publish either repository.

## Publishing

`main` holds the source. The `gh-pages` branch holds only the contents of `dist`. Run `node test.mjs` before publishing. To make the release commit, run `git subtree split --prefix=dist main`, then publish that commit to `gh-pages`.

`node package.mjs` rebuilds two copies outside the repository, in the parent folder: the single-file 3D studio (`ETE-Spatial-Audit.html`) and a ZIP of `dist` with all three pages. Keep imported records, exports and review notes out of the repository.

---

## 3-D ground, the port node and live calculation

- **Relief.** Real sites are drawn as a cut block at vertical scale 1:1. Barcelona: the walls show sea water down to the seabed and the ground below; around the map, land and seabed from the EMODnet Digital Terrain Model (CC BY 4.0, about 115 m cells, so the coastline is coarse). The Moon: the map, the zones and the machines are draped on the LOLA elevation model. Rules are always evaluated in the site frame; the terrain is for reading the scene. `tools/relief.py` rebuilds `dist/relief.js`.
- **Port node (Barcelona).** `dist/port-node.js` lists the infrastructure the trial depends on and the port rules that apply, each tied to a control-loop layer and to its source: the Barcelona Cable Landing Station (2Africa, Sant Adrià de Besòs, 7.6 km; position from PeeringDB, drawn as a bearing, never a guessed cable route), GNSS position fixes and the 5G telemetry radio (both marked assumed), the land-use rules for port public land and the ZAL, drone permits, the Machinery Regulation (from 20 January 2027), ISO 3691-4, the IMO MASS Code and the AI Act's critical-infrastructure obligations.
- **Live calculation.** In the site view, each moment's verdict is shown term by term for the selected machine: c_i = ±sd_i(x) − r − d_i per rule, then BLOCK if c < 0, ESCALATE if c < band, else PASS, and the worst over i. A missing position shows UNKNOWN.
- **The intent form for mathematicians.** Beside the form: F(x,y,z) = Σ w_k a_k(x) b_k(y) c_k(z) with Gaussian factors, the rank, the threshold τ, every term's weight, centre and width, and F evaluated under the cursor with its three largest terms. The axes are labelled with their 0 and 1.

Linearity Sphere is a trading name of ÉTÉ SPATIAL LTD (Company No. 17556437).
