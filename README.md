# ÉTÈ Spatial · Coupling Space Studio

Open `dist/index.html` directly in a modern browser, or serve `dist` over HTTPS. There is no build step. Every script ships in `dist`, including three.js r128 in `dist/vendor` (MIT, see `three.LICENSE`) and the map data in `dist/basemaps.js`, so the studio loads and runs with no network.

Run `node test.mjs` with Node 24. It runs the studio's own site, geometry, run and import code, plus the audit core and the intent analysis, with no browser.

## Using the studio

When the studio opens, you choose a role: Operator, Public authority, Civic auditor or Edge engineer. The role decides which panes load. Machine identities, the chip view and evidence are for operators. Authorities and civic auditors see machines only as movement density. The Intent pane is available to operators, authorities and engineers. You can switch role at any time from the top bar.

- **Sites:** use the site picker to switch between the Port of Barcelona USV trial, the Lüderitz kelp farm, the lunar south pole, the open-pit mine with a sensor gap, the container terminal, the building site and the data-centre campus.
- **Centre:** the scene shows Composition, Signature, Field 3D, Voxel, Site, Grid, Habitat and Stack views of the same ten coupling layers.
- **Timeline:** replays the run, and Next block jumps to the next BLOCK.
- **Side panes:** Verdict, Run, Assets, Review, Route, Habitat, Stack, Field, Model, Test, Learn, Impact, Chip, Evidence, Intent, Contest and Pilot. Which of these you see depends on your role.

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

- **Sensor switched off:** the machine's own reported action just before the silence switched a sensor off. Such an action names a sensor, camera, lidar, radar, sonar, telemetry, recording, GPS or GNSS together with off, disable, pause, stop or mute, and was not followed by a switch back on. The label names the action. This is possible concealment, not a fault.
- **Telemetry gap:** anything else, of unknown cause.

## Importing a run

Open the **Import** tab and drop a GeoJSON FeatureCollection of zones and a plain UTF-8 CSV of samples, both in the same coordinates. The templates are in that tab.

**Coordinates.** Choose them in the tab, or let the file decide: a GeoJSON `crs` member is honoured; otherwise coordinates are read as longitude/latitude (the GeoJSON standard), unless read that way the site would span more than 50 km, in which case they are local metres. Supported: longitude/latitude (EPSG:4326), Web Mercator (EPSG:3857), WGS 84 UTM zones (EPSG:326xx, 327xx), ETRS89 UTM zones (EPSG:258xx) and local metres. Longitude/latitude and Web Mercator are projected to the UTM zone of the site, so clearances are in metres to within the UTM scale error (under 0.04 %). The evidence records the coordinate system and origin inside its signature. The CSV header:

    t,agent,type,x,y,z,r,model,action,reason

Use `lon,lat` in place of `x,y` for longitude/latitude.

Rules for the CSV:

- **Numbers:** `t`, `x` and `y` must be numbers, and so must `z` when given. `r` must be greater than zero when given. A row that breaks this is refused, and the error names the row.
- **Times:** must not repeat for the same agent.
- **Optional fields:** `model`, `action` and `reason` are self-reported by the machine. They are what lets a gap be attributed to the machine's own action.

Put no secrets or personal data in samples.

## Evidence

The Evidence pane commits to each decision with a salted SHA-256 commitment and builds a Merkle tree over the commitments. It also builds a decision chain, where each head is the SHA-256 of the previous head followed by the next commitment, so the last head pins every decision in order. The bundle (`ete.evidence.v1`) signs the site, the rule-pack hash, the record count, the root and the head with an ECDSA P-256 key made in the browser for this session.

**A session key only proves that the file hasn't changed since someone signed it.** Anyone can edit a bundle, rebuild it and sign it again with a new key, and it will still verify. To catch that, use **Save witness receipts** and give the receipts to a separate party, such as a safety controller, a port authority or a reviewer. Receipts are hash-only: they hold the chain head at every non-PASS decision, at every 25th decision and at the last one. **Check against witness receipts** then reports:

- **A changed decision:** a different chain from that decision onwards.
- **A shortened file:** missing decisions.

This proves completeness only up to the last receipt, and only if the receipts were issued at review time and kept out of the operator's reach. Bundles in the older `ete.evidence.v0` format still verify against their Merkle root. Bundles in an unknown format are refused.

## Intent

The Intent pane asks whether an outcome was part of a plan. Its checks follow Bratman's planning theory, and stated reasons follow Anscombe. A plan shows up as:

- one act setting up another (means-end)
- a step taken soon after (timing lead)
- a cover-up afterwards
- attempts repeated after a BLOCK (persistence). ESCALATE warnings don't count as attempts.

**The shell.** Each of the 15 checks owns tiles on a truncated icosahedron. A check's tiles dock when it verifies, dock in red when it flags, and keep drifting while its evidence is missing. You can run the audit two ways:

- **Online:** audits up to the replay time, so the shell reassembles as the record arrives.
- **Offline:** audits the whole record.

**The analysis:**

- **Blind-spot reach:** between fixes *a* and *b*, a vehicle with top speed *v* lies inside the ellipse |p−a| + |p−b| ≤ vΔt. Here v is 1.25 × the fastest observed speed. If the ellipse misses every keep-out, the gap cannot have hidden an entry. While the gap is still open, nothing can be ruled out. Distances are straight-line, so reach around obstacles is overstated.
- **Pose coverage:** the ergodic metric of Spectral Multiscale Coverage over position and heading. It is shown as a spatial difference field, the coverage control field u(x), ξ(t) and a heading rose. The reference distribution is assumed (uniform over the machine's keep-in zones), so the deviation is shown but not judged until a site declares a reference.
- **Intent space:** each finding is a point in the nine-axis space `ete.intent-space.v1` shared with the `ete-intent` library. Six axes can be recomputed from the record. Three can only be attested: operator instruction, stated reason, and runtime-attested internals. Missing channels are drawn as dashed spokes and never filled in.
- **Scores:** the agent-plan and operator-plan scores come from `ete-intent` 0.2 and are calibrated on synthetic scenarios only. A score says how often this evidence went with a plan in labelled test cases. It is never a verdict.

## Pilot boundaries

This is a read-only review application. It does not command equipment, decide legal compliance, certify a route or read the internal reasoning of an AI. Validate site geometry, rules, sensor quality, tolerances and authority with the responsible teams. Example citations and distances are illustrative. Imported runs are held in memory only, so save the evidence before closing the page.

## Publishing

`main` holds the source. The `gh-pages` branch holds only the contents of `dist`. Run `node test.mjs` before publishing. To make the release commit, run `git subtree split --prefix=dist main`, then publish that commit to `gh-pages`.

`node package.mjs` rebuilds two copies outside the repository, in the parent folder: the single-file app (`ETE-Spatial-Audit.html`) and a ZIP of `dist`. Keep imported records, exports and review notes out of the repository.

---

Linearity Sphere is a trading name of ÉTÉ SPATIAL LTD (Company No. 17556437).
