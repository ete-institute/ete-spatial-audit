# ÉTÈ Spatial · Coupling Space Studio

Open dist/index.html directly in a modern browser or serve dist over HTTPS. The app has no build step or runtime network dependencies. Run `node test.mjs` with Node 24 for the calculation, view logic, input validation and evidence tests. These tests use a small DOM stand-in.

## Review a run

Select the site title to switch between the Barcelona trial, container terminal and open-pit example. Replay shows time in minutes and seconds. Use Audit log for individual samples. Select a row to inspect the limiting rule and review it. The Policies view compares two versions of the Barcelona test area. Reviews follow the selected version. Map buildings and equipment are drawn for context only.

The Coupling Space Studio source supplied the Barcelona and terminal examples, metric pose checks, layer weights, sample exchange formats, and SHA-256 Merkle construction. The mining scenario is synthetic. The UI focuses on spatial auditing. The broader research studio, non-industrial examples and other experiments remain in the original file.

## Integrators

Import a GeoJSON FeatureCollection and a plain UTF-8 CSV using the templates in Import run. Both files must use the same local metre frame. Longitude and latitude are unsupported. Each Polygon has one closed, simple exterior ring. Include name, kind (keepin or keepout), applies (an array of type strings), z0, z1, setback_m and band_m. Optional cite and layer fields preserve source context. Fill missing authority details before operational review.

CSV header example

    t,agent,type,x,y,z,r,model,action,reason
    0,AGV-01,agv,14,51,0,1.6,planner-v2,move,dispatch
    10,AGV-01,agv,90,51,0,1.6,planner-v2,move,waypoint

Time is seconds from run start. Samples must increase per agent. Radius and type must be constant per agent. No quoted fields or embedded commas. Model, action and reason are optional self-reported fields. Place no secrets or personal data in samples. Use up to 100 robots, 100 polygons, 500 vertices per polygon and 10,000 rows. The combined files must be below 4 MB and the rows times total vertices below 10 million.

## Evaluation and evidence

The engine subtracts radius and setback from signed permitted distance. Keep-in checks include the height ceiling and any raised floor. Keep-out checks apply when the vertical envelopes overlap. Negative clearance blocks. Clearance below the review band escalates. All other applicable checks pass. No applicable check yields Unknown. The most severe check wins, with smaller clearance breaking ties. Simulated tracks use linear interpolation and the Barcelona example explicitly omits telemetry during the declared gap. Imported tracks are evaluated only at supplied samples. An imported robot that sends no sample for more than twice its usual interval gets an Unknown row for the gap. If the robot's own reported action switched a sensor off before the gap (an action naming a sensor, camera, lidar, radar, sonar, telemetry, recording, GPS or GNSS with off, disable, pause, stop or mute, not switched back on), the row reads Sensor switched off and names that action: possible concealment, not a fault. Otherwise it reads Telemetry gap, of unknown cause. The open-pit sensor gap example shows a truck whose every sent sample passes while it switches its lidar off around the bench. Connecting lines show route context. They supply no evidence between samples. Coupling shading is a heuristic and has no effect on a verdict.

The JSON bundle (format ete.audit.v2) signs a SHA-256 report digest, the decision Merkle root and the head of a decision chain with ECDSA P-256 using an ephemeral browser key. Each chain link hashes the previous head with the next sample's digest, so one head pins every earlier decision in order. Preserve the fingerprint separately and use Evidence to verify a saved file. Property order matters. Signing covers the normalized report. Keep original inputs separately. The file includes robot coordinates, reported model fields and all review notes. CSV contains only the latest review per sample. Print summarizes transitions. No signer identity, trusted clock, authenticated telemetry provenance or retention guarantee is provided.

An ephemeral key proves only that a file is unchanged since someone signed it. Anyone can edit an export and sign it again with a new key, and it will verify. Export Witness receipts as well and give them to a separate party, such as the safety controller, port authority or a reviewer. They hold the chain head at every new Block or Escalate decision, every 25th sample and the last one, as hashes without positions. Evidence checks a file against them: a changed decision shows as a different decision chain from that sample on, and a shortened file as a missing decision. This gives completeness only up to the last receipt, and only if the receipts were issued when the run was reviewed and kept out of the operator's reach. Version 1 files still verify, and their chain is rebuilt from their samples.

## Pilot boundaries

This is a read-only review application. It does not command equipment, determine legal compliance, certify a route or infer the internal reasoning of an AI. Validate site geometry, rules, sensor quality, tolerances and authority with the responsible teams. Example citations and distances are illustrative. No live telemetry, shared accounts or server storage are configured. Example notes use local browser storage. Imported runs are held in memory only. Save evidence before closing the page. For multi-user use, provide controlled hosting and a separate approved evidence repository.

## GitHub Pages

The repository uses `main` for source and a `gh-pages` branch containing only the contents of `dist`. Run `node test.mjs` before publishing. The corresponding release commit can be generated with `git subtree split --prefix=dist main`. Publish it to the root of `gh-pages`. The app uses relative paths and needs no server, configuration variables or external assets.

Use `node package.mjs` to recreate the single-file app and static ZIP in the parent directory. Keep imported records, exports, and review notes out of the repository.
