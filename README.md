## What is it?

Native signal-integrity simulation for tscircuit boards. Describe each test with
`<simulation.pcbtransientchannelsimulation>` and `<simulation.pcbdriverreceiverchannel>`. `RoutedPipelineSolver` consumes the
resulting Circuit JSON, solves quasi-TEM 2D cross-sections along the actual routed copper (2.5D), assembles
coupled ladders with the IBIS buffers, and runs one transient per channel simulation in ngspice.
This draft implements the pipeline entry of [RFC #28](https://github.com/tscircuit/rfc/pull/28).

## How to use it?

Pass Circuit JSON directly to `RoutedPipelineSolver`. The solver reads material data
only from `pcb_stackup`. The solver selects one shared
`dielectric_characteristics[].frequency_hz` on a copy of the stackup.
For tools handling both analog and PCB files, `pcbSimulationInput(circuitJson)`
returns `undefined` for files without a PCB transient declaration. Otherwise
spread its Circuit JSON input into the solver. Every laminate and soldermask layer
needs a row at the shared frequency. The selected row takes precedence over
standalone permittivity and laminate loss values.

Each laminate needs its own loss tangent (Df), which may be zero. Interior
copper gaps use the same nearest laminate for both permittivity and loss.
Material metadata keeps a scalar `laminateLossTangent` for uniform boards.
Mixed values are listed bottom to top in increasing solver z order, one per
physical laminate, excluding copper gaps and masks.

Supply uniform copper conductivity and RMS roughness (mm),
and symmetric mask thickness, permittivity and loss. Explicit zero thickness
means bare copper. Missing data or an ambiguous frequency raises a diagnostic.
A fabricator preset alone may lack loss and roughness. The example below
assumes the exported stackup includes the required fabrication data.

```tsx
import { simulation } from "@tscircuit/core"

<board fabricatorPreset="jlcpcb_standard">
  {/* Place the routed endpoints and their simulation.ibismodel declarations here. */}
  <simulation.pcbtransientchannelsimulation name="DATA_TEST" bitRate="20Mbps">
    <simulation.pcbdriverreceiverchannel name="DATA" driverRef=".TX > .Y" receiverRef=".RX > .A" />
  </simulation.pcbtransientchannelsimulation>
  <simulation.eyediagram name="DATA_EYE" simulationRef="DATA_TEST" />
</board>
```

```ts
import { RoutedPipelineSolver } from '@tscircuit/signal-integrity-pipeline'
import { createNativeSolver, loadIbisSources } from '@tscircuit/signal-integrity-pipeline/node'

const solver = new RoutedPipelineSolver({
  input: {
    circuitJson, ibisCorner: 'typical', supplyImpedance: 'ideal',
    ibisSources: await loadIbisSources({ circuitJson, baseDir: '.' }),
    accuracy: 'standard', // Use 'refined' to check numerical sensitivity.
  },
  context: { runSolver: createNativeSolver(), progress: console.log },
})
await solver.solveAsync()
const { channelSimulations, files } = solver.getOutput()
for (const run of channelSimulations) console.table(run.measurements)
```

To show the results with Circuit JSON tools, convert the completed run into result records.
`simulationResultRecords` returns one `simulation_signal_waveform_result` per channel probe and one
`simulation_pcb_trace_cross_section` per trace in every solved wire section. It leaves the inspection
and its files unchanged.

```ts
import { simulationResultRecords } from '@tscircuit/signal-integrity-pipeline'

const resultRecords = simulationResultRecords({
  experiments: solver.experimentsAfter('ChannelTransientAnalysisSolver'),
})
const circuitJsonWithResults = [...circuitJson, ...resultRecords]
```

### Parallel execution of independent transmission lines

Use this separate entry point for an existing flat lossless-line SPICE deck.
The routed IBIS pipeline still solves coupled nets together. It already runs
separate experiments concurrently.

```ts
import { readFile, writeFile } from "node:fs/promises"
import { ChannelTransientAnalysisSolver } from "@tscircuit/signal-integrity-pipeline"
import { createNativeSolver } from "@tscircuit/signal-integrity-pipeline/node"

const result = await ChannelTransientAnalysisSolver.solveIndependent({
  deck: await readFile("ddr126_write.cir", "utf8"),
  runSolver: createNativeSolver({ maxConcurrentRuns: 10 }),
  sampleStepSeconds: 5e-12,
  relaxLineBreakpoints: false, // true opts into REL=2 independently of worker count
})
console.log(result.jobs.length, result.vectors.length)
await writeFile("write.raw", result.toRaw())
```

```mermaid
flowchart LR
  input["Flat deck"] --> validate["Check supported elements and output commands"]
  validate --> groups["Group terminals sharing an unknown potential"]
  groups --> lines["Apply REL=2 to lossless lines only on explicit request"]
  lines --> pool["Bounded ngspice processes"]
  pool --> decode["Decode local binary or runner ASCII samples"]
  decode --> grid["Check coverage and interpolate saved node voltages"]
  grid --> output["Subtract differential pairs and emit real vectors"]
  validate --> reject["Reject unsupported dependencies"]
  pool --> abort["On failure cancel siblings and discard partial output"]
```

Only ground and literal grounded DC voltage sources may be shared between
jobs. A resistor across clock legs, a shared feed impedance or a coupling
capacitor keeps those devices together. The solver accepts scalar R/L/C,
independent DC and piecewise linear voltage sources, lossless T lines with
Z0 and TD, numeric parameters, saved node voltages and one zero-start
transient. Each component needs a saved voltage. Subcircuits, behavioral
sources, mutual inductors and unknown directives are rejected before launch.
The DDR126 run/let/write control block is recognized only for differences
of saved voltages. Commands are never executed. The caller chooses the file
name and `toRaw()` writes ASCII data.

The sample step must divide the run duration. It sets the output grid only.
The transient step limits stay unchanged. With `relaxLineBreakpoints: true`,
each lossless line gets `REL=2`, which can reduce runtime and shift crossings.
Omit it or pass `false` to keep ngspice defaults. The result reports the
chosen boolean. There is no automatic selection or retry. Linear interpolation can miss sub-grid peaks. Independent solves
can take different adaptive steps from a monolithic run. Compare one worker
and multiple workers using the same grid. See [verification](docs/independent-transients.md).

### Required physical inputs

Copper joins are ideal shorts. The pipeline adds no leakage resistors to
ground. If a floating net needs a defined DC voltage, include its actual
bias or termination in the circuit. See [DC connectivity](docs/simulation-accuracy.md#dc-connectivity).

A single run needs `ibisCorner` and `supplyImpedance`. The sweep
supplies the corner itself. Complete the Circuit JSON stackup before running.
The old top-level `materials` option raises a `stackup` diagnostic.
The [synthetic fixture](tests/fixtures/synthetic-stackup.ts) is for regression tests only.

| Input | Meaning |
| --- | --- |
| Copper `electrical_conductivity_s_per_m` | Uniform conductivity in siemens per metre for foil and plating. |
| Copper `rms_surface_roughness` | Root mean square foil roughness in millimetres. Zero selects smooth foil. Barrels remain smooth. |
| `dielectric_characteristics[].frequency_hz` | A single shared characterization frequency between 10 MHz and 5 GHz. |
| Laminate `relative_permittivity` and `loss_tangent` | Permittivity may vary by layer. The loss tangent must be uniform. |
| Soldermask `thickness` | Same thickness in millimetres on both faces. Zero declares bare copper. |
| Soldermask `relative_permittivity` and `dielectric_characteristics[].loss_tangent` | The same mask material on both faces. Declare both even at zero thickness, where they contribute no mask volume. |
| `supplyImpedance` | `"ideal"` adds no board feed. Inferred supplies alone clamp die voltages. A retained physical source still drives package rails. A series R/L object always enables package rails, even at zero R and L. |

By default a signal needs copper directly above or below its centerline.
An uncovered segment raises `stackup` with the trace ID. For an exploratory
run, `referenceEdgeLimitMm` explicitly permits an [edge approximation](docs/simulation-accuracy.md#reference-coverage).
It is independent of the nearby copper search radius.

Square sources require a pulse width or duty cycle and positive edge times.
The Workbench prompts for editable settings before a run. Only its topology preview
uses the example directly. See [what changed and how to migrate](docs/simulation-accuracy.md#required-inputs).

### Handling errors

Use `Diagnostic.from` on the caught value. It works across the package and
its Node adapter, including separate bundled copies and JSON messages.

```ts
import { Diagnostic } from "@tscircuit/signal-integrity-pipeline"

try {
  await solver.solveAsync()
} catch (error) {
  const issue = Diagnostic.from(error)
  if (!issue) throw error
  if (issue.code === "native_solver" && issue.upstream?.code === "ENOENT") {
    console.error("Install ngspice or check its executable path.")
  } else {
    console.error(issue.domain, issue.code, issue.text, issue.subjects)
  }
  // Stop here. A failed solve has no complete output.
}
```

For a via diameter error, use the `record` subject as the via ID and
the `option` subject as the span (`barrel`, `topStub` or `bottomStub`).
`via_diameter_required` means the equivalent diameter at
`viaCoaxDiameterMm[viaId][span]` is missing or invalid. Obtain it from
the geometry or an independent model. `via_diameter_unexpected` means
remove that entry because the opening was measured or the stub is absent.

Before solving, inspect `solver.boardIssues` for Circuit JSON records carrying
`error_type` or `warning_type`. Each read returns a copy. For example, narrow
on `issue.type === "pcb_trace_error"` to read `pcb_trace_id` and `pcb_port_ids`.
The list covers the entire board, including unrelated routes. Check the
original severity and scope when deciding whether to proceed. The pipeline
does not automatically reject every board issue.

Planning failures use the same contract. For example, `stimulus_missing`
identifies the ports that need an aggressor state. `channel_model` can point
to a port with no model. `simulation_scope` can identify an invalid option
by name in `subjects`, including `nearbyGapMm` and
`ibisSwitchingCoefficientTolerance`. The latter now throws a `Diagnostic`
instead of a `RangeError`. Some board-wide failures have no subjects.

During IBIS parsing and conversion, `issue.code === "ibis_model"` can carry
`issue.upstream` with source `"ibis-to-spice"` and its original code, such as
`"missing_corner"`. Reference errors keep their more specific pipeline codes.

Use `code` for decisions and `subjects` for exact IDs. The displayed message
and the debugger's `solver.error` can change wording. The local HTTP service
sends a structured `diagnostic` alongside its display string when available.
JSON omits the stack and original cause. Text and artifact paths can still
contain local details. Unknown records, cancellation and ordinary exceptions
can fall outside this contract. Preserve them for the caller.

Custom `runSolver` implementations must reject on failure (preferably with
a `Diagnostic`) or return a nonzero integer `exitCode`. A resolved result
with no exit code signals success. The pipeline checks required files, raw
vectors and time coverage. It retains stdout and stderr for inspection.
ngspice echoes circuit titles, so log words cannot reliably indicate failure.
A backend that reports success with complete data and a failure only in its
logs will be treated as successful.

To compare all three vendor columns, run this instead of a single solve.

```ts
const { runs, extremes } = await RoutedPipelineSolver.sweepIbisCorners({
  input: { circuitJson, ibisSources, supplyImpedance: "ideal" },
  context: { runSolver: createNativeSolver(), progress: console.log },
})
console.table(extremes.map(({ name, peak, constantPattern }) => ({
  name, peakV: peak.volts, peakCorner: peak.corner,
  quietMarginV: constantPattern?.volts,
})))
```

For [angled trace pairs](docs/simulation-accuracy.md#angled-traces), the solver
samples the changing separation and limits the length counted against each trace.
It models electric coupling only for these pairs.

The [400 Mbps DDR3 coupon](docs/simulation-accuracy.md#high-rate-two-trace-ddr3-experiment)
shows how a single fixed sampling clock can have a narrower opening than
any individual corner. It also documents why the 800 Mbps sweep stopped.

The sweep runs three simulations per experiment, or nine with `checked`.
It keeps all three inspections in memory. Each run uses one board-wide
column. These are observed extremes across the selected patterns.

### How much should I trust a capture?

An [independent Maxwell calculation](docs/simulation-accuracy.md#independent-full-wave-pair-reference)
found about 1% delay error for one uniform pair near 4.71 GHz. This check
does not cover vias or receiver voltages. A separate [electrostatic via
check](docs/simulation-accuracy.md#via-aperture-reference) found a 61%
capacitance overestimate for a 0.3 mm opening in the old coax model.
All modes now solve the field for through vias with round, centered
plane openings. The discrepancy on that layered example falls to 2.0% in
standard and 1.0% in refined. For a missing or irregular
opening, assembly requires an explicit [equivalent coax diameter](docs/simulation-accuracy.md#required-via-geometry)
for that span. For example, `input.viaCoaxDiameterMm = { pcb_via_0: { barrel: diameterMm } }`
uses a diameter you supply for the connected barrel. The error identifies
the exact via and span. No value is needed for measured round openings.

See the [loss equations, regeneration and assumption audit](docs/loss-fit.md).

Signals crossing the same two ground pours with one reference at each
end share a [magnetic field solve](docs/simulation-accuracy.md#shared-via-fields).
Inspect `mutualInductances` on the via records for signed coupling.
The model omits mutual capacitance and propagation along the planes.

For [ground returns](docs/simulation-accuracy.md#which-vias-carry-return-current),
a single stitch uses the exact round-cylinder gap solution. With multiple returns,
the solver includes all eligible stitches in the extracted geometry and
uses sine and cosine pairs to represent current crowding on each barrel.
[The rotation test](docs/simulation-accuracy.md#rotation-check-for-multiple-return-vias)
compares the result against an independent static field calculation. Large
via fences cost more because storage grows quadratically and worst-case
solve time grows cubically. Inspect `returnStitches[].vacuumTransitSeconds`
against the edge time. The field assumes instantaneous current sharing.
The stitch must land on the same copper pours referenced by the traces.
A matching net name alone cannot establish a return path. An unresolved
transfer raises `supply_reference` with the signal via ID.
The magnetic calculation assumes infinite planes and round barrels.

Use `standard` for quick comparisons. Set `input.accuracy` to `"refined"` for
a denser field mesh and route ladder, half the maximum time step, tighter
ngspice tolerances, the nine-pole loss fit and finite reference-foil loss
when the reference layers in each coupled group share a diffusion time.
Refined and checked runs reject incompatible groups with `simulation_capability`.
Standard uses infinite-thickness returns throughout. Both standard and refined run once.
All modes solve each scoped parallel section together. Wide buses can
require more memory and transient solve time. For checked mode, supply
`accuracy: { mode: "checked", voltageV, timeSeconds }`. These are the largest
numerical differences your decision can tolerate in volts and seconds.
Both must be finite and nonnegative. The string `"checked"` alone is no
longer accepted. This runs three simulations. Read `channelSimulations[i].resolutionCheck` for the maximum voltage
change from halving the step and refining the mesh separately.
`resolutionCheck.probes[i].maxSpreadV` includes differences between the two trials. Check
`resolutionCheck.probes[i].decisionChanged` even for deviations below your voltage limit.
Checked sweeps intersect timing openings and take the lowest center and
quiet margins over all nine simulations. A sensitive or undersampled
corner withholds those combined results. Individual captures remain available.
A loss greater than `timeSeconds` between the widest individual
opening and the shared opening in a resolution check also flags sensitivity.
For a source-synchronous comparison, put one clock with `pattern="clock"`
and `offset="0.5UI"` in the same simulation as its zero-offset data lanes.
Read `measurements[i].strobe` for the shortest valid time before and after
received clock edges and `strobe.minimumDataMarginV` for the worst voltage
margin at those crossings. A zero crossing alone gives no timing estimate.
Sweep results report conservative minima in
`extremes[i].commonStrobe` when all runs support them. Group only lanes that share that clock.

To deduct receiver requirements, import `strobeBudget` from the package.
Use the same channel from one run or each run of a corner sweep. Match
the probe location and voltage guides to the receiver specification.
Pass a single name or a list such as `probe: ["DATA_0_DIE", "DATA1_0_DIE"]`
for lanes sharing the same strobe and timing requirements.
Changing the drive pattern, voltage guides, probe set or accuracy setting
between runs makes the combined budget unavailable with reason `coverage`.

```ts
const timing = strobeBudget({
  channels: [channel],
  probe: "DATA_0_DIE",
  setupSeconds,
  holdSeconds,
  uncertaintySeconds,
})
```

For an evaluated budget, `timing.limiting.setup`, `.hold` and `.voltage`
identify the probe and zero-based index in `channels` for each minimum.
`minimumDataMarginV` applies at the observed sampling edges. A proposed
clock shift changes the sampling instants and needs a new voltage check.

Read [signed slack and feasible clock shifts](docs/simulation-accuracy.md#strobe-budget)
only when `timing.status === "evaluated"`. All three inputs are required.
The calculation runs on existing captures and adds no simulation work.

A [late first edge](docs/simulation-accuracy.md#longer-forwarded-clock-routes)
sets the phase of subsequent search intervals if it arrives before the next
rise is commanded. Use `strobe.peakToPeakClockDelaySeconds` for the observed
[within-run delay range](docs/simulation-accuracy.md#observed-clock-delay-variation),
including startup. See
[assumptions and missing-edge handling](docs/simulation-accuracy.md#forwarded-clock).

Check `measurements[i].railRange` on die rails. An excursion beyond the
vendor pullup-minus-pulldown voltage range sets `outsideRailRange` on the resolution check and
corner summaries, suppressing combined timing. Missing ranges are untested.
A stable numerical result can still exceed the modeled voltages.

A missing return path stops deck assembly. Check the named via, both
reference pours and the ground stitch connecting them. A ground stitch
cannot model transfer to a power plane. Such paths are unsupported.

Read `measurements` for voltage extrema, swing and optional scalar threshold
entries. Inspect `margin.missedCenters` and the zero-based bit indices in
`margin.missedCenterBits` on driven receivers. A differential
pair needs an ordered IBIS `[Diff Pin]` match with a positive `vdiff`
for logic margins. Check [the 800 Mbps strobe example](docs/simulation-accuracy.md#differential-strobe)
for its limits.
When complete bits include both logic levels, `margin.samplingWindow` gives
the widest interval of sample phases that worked within every transmitted
bit. Delay shortens this interval. For a clock that can shift, inspect
`margin.arrivalWindow` for the opening aligned to the first receiver edge.
If a later command could explain that edge, `margin.ambiguousArrival`
flags the ambiguity and the aligned opening is withheld.
The sweep's `extremes[i].commonWindow` intersects all observed openings
across comparable corners. Times include the delay from transmission.
These are finite-pattern checks without clock recovery.
A negative `margin.constantPatternMarginV` flags a quiet-line excursion even
if it fell between bit centers. Ringing can add entries. Check `compiled.evidence.warnings` before using the receiver voltages.
With `"ideal"` and inferred supplies alone, die rails are ideal. A retained voltage
source or R/L feed selects package rails across the simulation.
[Check rail mappings and package limits](docs/package-power.md) before
interpreting droop. To model a board feed, set `input.supplyImpedance`
to a measured or estimated `{ resistanceOhms, inductanceH, capacitanceF }`.
To isolate the package, set `{ resistanceOhms: 0, inductanceH: 0 }`.
This holds the board supply ideal while allowing the die voltage to move.
If you know the die supply network, use
[`supplyImpedance.dieBypass`](docs/package-power.md#explicit-die-bypass)
to specify its series resistance, inductance and capacitance once per
shared die rail pair. Omitting it adds no die capacitor.
For package-fed rails, map each physical power and ground pin to its own
chip port. Additional pins with the same IBIS signal name and role on the
same board net share the selected reference when it is unique. Unmapped
balls contribute nothing. See [package assumptions](docs/simulation-accuracy.md#mapped-package-connections).
Each inferred rail and identified DC supply gets the same feed and a
`SUPPLY_i` board-side probe. Square-wave sources keep their specified waveform. Set `input.ibisCorner` to `"minimum"`, `"typical"`
or `"maximum"` for one vendor model column across the board. Ground returns use an
infinite-plane spreading estimate over the shared vertical span. A ground-to-power reference
change has no solved return path and blocks receiver margins. Slots, finite plane edges
and cavity modes remain outside the model. A completed capture alone cannot establish timing compliance.

Use the complete material declaration above for every run.

See [simulation accuracy and known shortcuts](docs/simulation-accuracy.md)
for exact settings, evidence fields and an example where refinement helped
one peak and made another less consistent.

### Model inputs and execution

`loadIbisSources` reads local files inside `baseDir` by default. Pass
`allowRemote: true` for trusted designs with a direct HTTPS URL such as
`ibisModelUrl="https://example.com/models/driver.ibs"`. Use a renderer that accepts hosted assets
(tested with `@tscircuit/core` 0.0.2526). The declared URL is recorded in
simulation evidence. Use a public `.ibs` link without credentials, query or
fragment. For vendor archives, extract the model first and use its local path.
The Node adapter downloads each URL once per call, checks public IPv4
destinations using the first DNS A record on every hop and allows up to
eight URLs per board, three redirects,
30 seconds and 16 MiB per download. Downloads run sequentially, so eight
URLs can take up to four minutes. The solver only reads supplied bytes,
keyed by the project path or the original HTTPS URL. For reproducible runs, archive the exact model bytes and compare their
SHA-256 hashes with the plan manifest.

The `Board` type describes Circuit JSON, IBIS sources and board-wide settings.
Planning attaches one `Experiment` for each declared transient run. The
`{ runSolver, progress }` context supplies the execution capability. Circuit JSON durations and channel offsets are in milliseconds.
Captured solver timestamps are in seconds. Each entry in `channelSimulations` holds its compiled ngspice deck,
evidence and completed probe capture.
Captures are candidate evidence without independent convergence qualification.
`files` maps every artifact path to its bytes; writing them is the caller's choice.
A board with no channel simulations completes after planning without invoking a solver.

Routed branches are simulated when each branch is its own two-port trace and the branches meet
at a pad. A trace with more than two ends, a port-to-net trace and routed copper loops fail.
Inline IBIS coupled package matrices are
validated before the deck is built and lowered to a passive lumped package. Unlisted
pins follow the IBIS [Pin]/[Package] hierarchy and merged rail bus rules;
missing or invalid matrix definitions still fail.
With inferred ideal supplies, the converter holds die POWER/GND at the selected bias. Retaining a physical source or specifying a feed releases
converter rail clamps and keeps package R/L/C in the path. All runs include `_DIE` probes
relative to internal pulldown or the opposite differential die pad (required for pairs), plus
`DIE_RAIL_` supply probes. Unsuffixed receivers are board-pin measurements.
The solver rejects reversed die supplies. Positive rails alone do not
establish that the fixed-bias model is valid.

The TSX examples use the pinned `@tscircuit/core` preview. Place transient
simulations and eye diagrams directly under the board, including when it
contains cached subcircuits. Core checks endpoint connectivity and routing,
supplies preset via plating, and plans omitted pseudo-random binary sequence (PRBS) seeds by channel name.
The pipeline reads the IBIS assets and validates the selected model capabilities.
By default, planning searches up to the diagonal of the board bounding
rectangle. This covers all in-board XY separations across all layers. An empty intervening layer does not shield a crossing.
Large boards can cost more and newly included drivers can require declared
stimulus. To limit that cost, set `nearbyGapMm` on the solver input.
A simulation's `nearbyCopperInclusionDistance` takes priority. To reproduce
the former default, set `nearbyGapMm: 32`. A shorter distance can exclude
aggressors. Check sensitivity by expanding the distance.

Aggressors are output-capable pins retained by the copper scope that do not
drive a declared channel in the simulation. This includes bidirectional
receivers. Declare their state on the simulation. Use `aggressorPattern="0"`
or `"1"` for a quiet level, or use a channel pattern such as `"clock"` or
`"prbs7"` to switch at the simulation bit rate from time zero.
`aggressorDisabled` takes precedence and requires every aggressor
model to support high impedance. The selected channels (victims) keep their
own `pattern` and `driverDisabled` settings. TSX authors need a core build that
emits the aggressor fields.

Install ngspice before running a solve. `createNativeSolver({ tools: { ngspice } })`
accepts an executable path. Native processes use `OMP_NUM_THREADS=1` and share a
default limit of four concurrent runs, leaving one logical CPU free when possible.
Set `createNativeSolver({ maxConcurrentRuns: 2 })` for a separate adapter queue.
The built-in native and HTTP adapters opt into up to four submissions per
transient step by default. Injected runners run sequentially unless configured otherwise. Set
`context.maxConcurrentRuns` on `RoutedPipelineSolver` to override the runner's limit.
Vendor IBIS files and user-supplied board JSON stay in local, gitignored paths.

A new command may arrive during the previous edge if both measured
fixtures and both switching coefficients show the next edge is still idle
through the join. The converter preserves active sample times and rejects
active overlap. See the [9 mA strobe experiment](docs/simulation-accuracy.md#slower-strobe-at-800-mbps)
for the tolerances and timing impact.

By default the compiler retains every IBIS pullup and pulldown switching knot.
For faster experiments, explicitly set `ibisSwitchingCoefficientTolerance`.
The examples use 0.001, or 0.1% of a unit coefficient. This bounds interpolation
of the dimensionless current multiplier, not receiver voltage error.
The compiler preserves endpoints, local extrema and the times where a hold starts
or ends. Physical voltage sources and static IBIS tables are unchanged.
Set `input.ibisSwitchingCoefficientTolerance` to a finite nonnegative value to
adjust the bound, or to `0` to keep every original breakpoint.

### Local fixture site

Run `bun install --frozen-lockfile && bun run dev` with **ngspice on PATH**. Cosmos opens
[http://127.0.0.1:5000](http://127.0.0.1:5000); its Vite fixture renderer and local
API use port 5050. Both bind only to `127.0.0.1`.

The sidebar lists the two-trace TSX board, every signal level, the DDR3 addr/cmd
scope, and a paste/upload Circuit JSON page. Each mounts `GenericSolverDebugger`
with `RoutedPipelineSolver`. Step through channel simulation planning, copper geometry, RLGC fields, the
channel netlist, network assembly and the local ngspice transient. Captures remain candidate
results without independent convergence qualification. The DDR addr/cmd page
runs the full 8 ns transient in about 25 minutes of local ngspice (1,503 s measured),
after about 4 minutes of extraction. Times grow on a busy machine.

Set `IBIS_MODEL_DIR` to the examples' local vendor directory (default `models`).
The DDR3 fixtures and offline examples use `examples/am3352-ddr3/board.circuit.json`
by default. Set `SI_DDR3_BOARD` to an absolute path to use a different export.
For a different export, the offline address/command scripts also require
`SI_DDR3_PHYSICS` pointing to a local JSON object with
`ibisCorner` and `supplyImpedance`. Optional keys are `nearbyGapMm`,
`viaCoaxDiameterMm`, `referenceEdgeLimitMm` and
`ibisSwitchingCoefficientTolerance`. The Circuit JSON and DDR3 address/command
debugger pages require the same object before loading the solver.
The debugger and offline scripts require complete stackup data, including on example boards.
The bundled AM3352 export lacks a stackup. Supply a complete export through `SI_DDR3_BOARD` for simulation.
The sample is the only full-board Circuit JSON approved for this repository.
Keep vendor IBIS files and other board exports in local, gitignored paths.

The sample came from rendering the Nov 9 source package's `index.tsx` with
`RootCircuit` from `@tscircuit/core@0.0.2468` and `@tscircuit/props@0.0.746`,
using `circuit-json@0.0.561`. Routing was disabled during the render to use the
saved copper. Bun resolved CAD asset imports to package-relative URLs.
The [AM3352 board source](https://github.com/0hmX/am3352-ddr-track-a-local-dfm-wip-20261007)
contains the TSX and the saved routes.

To run the address and command simulation, place `sprm552c.ibs` and
`W631GG6MB-12.ibs` in `models/` or in the directory selected by `IBIS_MODEL_DIR`.

```mermaid
flowchart LR
  fixture["Cosmos TSX / uploaded Circuit JSON"] --> debugger["GenericSolverDebugger · routed stages 1–6"]
  assets["Local vendor IBIS files"] --> debugger
  radius["Edit nearby_copper_inclusion_distance in mm"] --> workbench
  radius --> download["Export the same simulation declaration"]
  start["SI Workbench · Home / Default / DDR"] --> workbench
  boardFile["AM3352 DDR3 sample board"] -->|"GET /api/local-boards/ddr3"| start
  boardFile -->|"GET /api/local-assets/ddr3-board.json"| debugger
  assets --> workbench
  workbench["SI Workbench · routed stages 1–6"] --> transient
  debugger --> transient["ChannelTransientAnalysisSolver · stepAsync"]
  transient <-->|"POST /api/run-solver · result or diagnostic"| queue["Vite middleware · bounded queue"]
  queue <-->|"isolated temp dir · OMP_NUM_THREADS=1"| native["Local ngspice on PATH"]
  disconnect["HTTP client disconnects"] --> queue
  queue --> cancelled["Withdraw queued run or terminate active ngspice"]
  capture --> arrival["Require a unique data midpoint crossing through to the target logic band for alignment"]
  transient --> capture["Actual waveform samples"]
  capture --> timing["Reject flat clock midpoints, check receiver bands, center searches on the first received clock edge and measure delay and data at qualified crossings"]
```

The backend validates JSON bodies, checks same-origin loopback
requests, rejects other solvers and executable/cwd options, and caps concurrent
native runs and version probes. A disconnected client releases a queued request
or terminates its active ngspice process. Set `maxConcurrentRuns` in the middleware options
to give the server its own limit. `GET http://127.0.0.1:5050/api/solvers` reports ngspice
availability and version. A missing binary shows `ngspice not found on PATH`.

### SI Workbench

Run `bun run dev` to open **Home** in the **SIWorkbench** group at the top of
the Cosmos sidebar.

- **Home** has a Start Page with **Open Circuit JSON…**, recent files, both
  samples, and the local ngspice status.
- **Default** opens the built-in parallel bus sample.
- **DDR** opens the included AM3352 DDR3 board with address and command
  simulations declared by the fixture.

The Vite server streams the sample board over loopback. The Workbench loads
available vendor IBIS files from the local model directory. With those files
and **ngspice on PATH**, press **F5** to run a local
transient and inspect waveforms and eye diagrams in the Oscilloscope. The
Workbench also supports 2D and 3D copper inspection and edits to stackup,
embedded IBIS models, and stimulus.

The inspector, planner and exported simulation share
`nearby_copper_inclusion_distance` in millimetres. For older Workbench
exports, move the intended distance to this field and remove
`workbench_scope_distance_mm`. If both are present, check which distance
you intended. Planning stops with `simulation_scope` and the simulation ID
until the legacy field is removed.

External IBIS loading and board-wide design rule checks are future work. The
pipeline rule for receivers that act as aggressors is pending.

## General workflow

```mermaid
flowchart TD
  local["Contained local files"] --> loader["Node adapter · loadIbisSources"]
  remote["Direct HTTPS .ibs URL"] -->|"allowRemote"| loader
  loader --> board
  imports["Imported Circuit JSON"] --> physics["Supply a separate board physics object"] --> board
  sweep["Optional sequential IBIS sweep"] -->|"One board per vendor column"| board
  board[/"Board · Circuit JSON, IBIS sources, corner and supply choice"/] --> s1["1. Admit each channel simulation and lower its declarations"]
  s1 -->|"Missing physical inputs"| inputError["Diagnostic with the missing option"]
  s1 -->|"No search distance or usable dimensions"| gapError["simulation_scope · supply nearbyGapMm"]
  s1 --> manifest["Transient channel simulation plan manifest with ambiguous package pin warnings"]
  s1 -->|"Legacy workbench_scope_distance_mm"| migrate["simulation_scope · reconcile the declared distance"]
  s1 -->|"Experiments"| s2["2. Extract scoped copper and wire sections"]
  s2 -->|"Uncovered signal and no permitted edge"| noReference["stackup · trace ID and location"]
  s2 -->|"Copper"| s3["3. Calculate coupled RLGC matrices"]
  s2 -->|"Angled wires"| angle["Allocate available length before solving nonzero capacitive contributions"]
  angle -->|"Oblique coupling capacitors"| s5
  s3 -->|"Rlgc"| s4["4. Allocate SPICE nodes, group supply pins, check edge overlap and compile IBIS package rails"]
  s5 -->|"Material frequency outside the loss fit"| fitError["simulation_capability · supply in-band material data"]
  s5 -->|"Incompatible finite foils"| foilError["simulation_capability · check the reference stack"]
  s5 -->|"Invalid energy pivot"| invalidEnergy["electrical_input · check extracted matrix"]
  s4 -->|"Netlist"| s5["5. Solve shared via fields, project joint magnetic energy, group return losses, assemble coupled ladders and emit the SPICE deck"]
  s5 -->|"Missing or irregular opening without a declared equivalent"| stop["Stop with via ID and required span"]
  s5 -->|"Unresolved reference transfer"| unsupported["Stop with via ID"]
  s5 -->|"Duplicate or unmapped die bypass"| bypassError["Stop with the option or port ID"]
  s5 -->|"Deck"| s6["6. Run bounded batches and admit complete probe vectors"]
  s6 <-->|"RunSolver"| ng{{"ngspice"}}
  s6 -->|"Capture and rail checks, optional sensitivity check"| out[/"Inspection and sealed artifact ledger"/]
  s1 -->|"no channel simulations"| out
  out -->|"Match inputs and intersect lane timing requirements"| budget["Strobe slack, limiting lanes and shift interval or unavailable reason"]
  out -->|"After all three sweep runs"| compare["Compare common probes and check resolution and rail ranges before combining margins"]
```

The pipeline is inspectable with solver-utils. All six stage rows exist before the
first step. Each stage publishes results in planning order.

The site's `Step` input starts at 0 for the initial view. Enter 1–6 to inspect a
retained stage. The next pipeline advance selects the active stage. Stages that
have yet to run show a status note. You can step synchronously up to stage 6,
where each async step awaits a batch of independent ngspice runs.

<!-- routed-stages:start -->
| # | Stage solver |
|---|---|
| 1 | TransientChannelSimulationPlanSolver |
| 2 | CopperGeometryExtractionSolver |
| 3 | TransmissionLineRlgcSolver |
| 4 | ChannelNetlistSolver |
| 5 | ChannelNetworkAssemblySolver |
| 6 | ChannelTransientAnalysisSolver |

```mermaid
flowchart LR
  s0["TransientChannelSimulationPlanSolver<br/>Attach one Experiment per declared run"]
  s1["CopperGeometryExtractionSolver<br/>All planned channel simulations, one item per step"]
  s2["TransmissionLineRlgcSolver<br/>All planned channel simulations, one item per step"]
  s3["ChannelNetlistSolver<br/>Compile one IBIS model per step"]
  s4["ChannelNetworkAssemblySolver<br/>All planned channel simulations, one item per step"]
  s5["ChannelTransientAnalysisSolver<br/>Run a bounded batch per async step"]
  input["Circuit JSON"] -->|pcbSimulationInput for mixed files| board["Resolved Board"]
  input -->|Direct solver input| resolve["Read material data from pcb_stackup"]
  resolve --> board
  resolve -->|Incomplete stackup| rejected
  input -->|No PCB declaration| skip["Return undefined"]
  input -->|Missing or ambiguous material data| rejected["Diagnostic"]
  board --> s0
  s0 -->|"Experiments"| s1
  s1 -->|"Copper"| s2
  s2 -->|"Rlgc"| s3
  s3 -->|"Netlist"| s4
  s4 -->|"Unresolved reference transfer"| unsupported["Stop with via ID"]
  s4 -->|"Deck"| s5
  s5 <-->|"await RunSolver"| engine["local native ngspice"]
  s5 -->|"Capture and rail checks, optional sensitivity check"| output["Inspection and sealed artifact ledger"]
```

```mermaid
stateDiagram-v2
  [*] --> TransientChannelSimulationPlanSolver
  TransientChannelSimulationPlanSolver --> CopperGeometryExtractionSolver: all channel simulations completed
  CopperGeometryExtractionSolver --> TransmissionLineRlgcSolver: all channel simulations completed
  TransmissionLineRlgcSolver --> ChannelNetlistSolver: all channel simulations completed
  ChannelNetlistSolver --> ChannelNetworkAssemblySolver: all channel simulations completed
  ChannelNetworkAssemblySolver --> ChannelTransientAnalysisSolver: all channel simulations completed
  ChannelTransientAnalysisSolver --> [*]: all channel simulations completed
  TransientChannelSimulationPlanSolver --> failed: invalid channel simulation input, including undeclared aggressors
  CopperGeometryExtractionSolver --> failed
  TransmissionLineRlgcSolver --> failed
  ChannelNetlistSolver --> failed
  ChannelNetworkAssemblySolver --> failed
  ChannelTransientAnalysisSolver --> failed: first planned error, cancel later runs
  failed --> [*]
```
<!-- routed-stages:end -->

Missing electrical facts fail explicitly. Numerical settings come from selected
IBIS edge rates, bit rates, stackup and actual routes. Every channel simulation produces an
independent run. A differential endpoint drives opposite physical levels and
measures P minus N. Quiet channels remain connected and are probed at the far
receiver and at the near quiet driver. Single-ended probes always use their chip's
local ground. Numeric offsets are seconds. Automatic duration ends when the
last channel or switching aggressor completes one full pattern at its
declared bit rate after its offset.
Clock uses two unit intervals, a switching literal uses its bit count, and
PRBS7 uses 127 unit intervals. Quiet channels use one unit interval from time
zero. A default clock-only or short-literal capture shows the time trace. Set
`duration` for a longer recording or to run PRBS15 or PRBS31. Explicit durations
are used as supplied.
Specify one IBIS corner or use the three-column sweep.

### 2D RLGC calculation

Standard runs [sum weak neighbors](docs/simulation-accuracy.md#when-weak-neighbors-add-up)
before dropping parallel coupling. Dense buses can require larger field solves.

The 2D resistance, inductance, conductance and capacitance (RLGC) calculation takes rectangular conductors, reference planes and dielectric layers.
It returns per-unit-length capacitance, inductance, DC resistance, and coefficients for dielectric and skin loss.

```mermaid
flowchart LR
  section["All scoped wires in each parallel section"] --> crossSection
  crossSection["Cross-section geometry"] --> panels["Plan and build boundary panels"]
  panels --> fields["Calculate electrostatic fields and loss coefficients"]
  fields --> matrices["Check reciprocity and passivity"]
  matrices --> coefficients["Per-unit-length matrices"]
```

```mermaid
stateDiagram-v2
  [*] --> CrossSectionReady
  CrossSectionReady --> Meshed: valid geometry and panel budget
  CrossSectionReady --> CalculationFailed: invalid geometry, options or panel budget
  Meshed --> CoefficientsReady: finite, reciprocal and passive matrices
  Meshed --> CalculationFailed: singular, nonfinite, nonreciprocal or nonpassive matrices
  CoefficientsReady --> [*]
  CalculationFailed --> [*]
```

## Development validation

Install dependencies with `bun install --frozen-lockfile`, then run `bun test`.
Optional checks use `test.skipIf` and known failures still execute through `test.failing`.
Run `bun run fetch:vendor-models` and put `ngspice` on PATH before running the IBIS tests locally.

Run `bun run test:package` to verify the packed package in Node and Bun.

SVG visual baselines in `tests/**/__snapshots__/` use the `.snap.svg` suffix so GitHub displays image previews.
The visual-test helper compares their contents byte for byte.
