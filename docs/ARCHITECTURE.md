# Signal-integrity pipeline architecture

`RoutedPipelineSolver` is the public entry. It consumes Circuit JSON source records
from RFC #28. `pipeline/prepare-channel-simulation-by-id.ts` groups channel simulations and derives
private settings and native declarations, one channel simulation per planning step. The lowered
transient records are private and never appear in the input Circuit JSON.

The stack retains Circuit JSON validation, physical stackup and stimulus helpers, IBIS asset loading and the ngspice adapter.
Declare transient channels in Circuit JSON. Signal preparation validates endpoint topology, selected IBIS capabilities,
timing, pseudo-random binary sequence (PRBS) patterns and declared aggressor states.
`TransientChannelSimulationPlanSolver` reads the `Board` and attaches one immutable `Experiment` per declared channel simulation. An experiment carries its lowered Circuit JSON, copper scope, receiver paths and controls.
Ideal wires, named nets and internal pin ties form the source groups used by SPICE.
A named net can span the extracted traces connecting its own contacts, including multipoint ideal junctions.
Channel planning and netlist generation use the same receiver graph. Its paths traverse ideal junctions, extracted traces and series passives.
Rail shunts and differential terminations stay outside those paths, including terminations attached by both copper and ideal wires.
Each extracted trace keeps both physical contacts. The netlist stage checks their selected models and detects signal contacts tied to ground.
Removing an extracted trace or series passive from the receiver graph must disconnect its two ends.
An alternate path reports the physical contacts and distinguishes an entirely routed loop from a bypass through ideal wiring.
`CopperGeometryExtractionSolver` models scoped traces, vias, reference pours, and pad contacts. It groups wires into sections with consistent nearby copper and reference surfaces.
`TransmissionLineRlgcSolver` calculates joint per-unit-length RLGC matrices for each scoped parallel section.
Planning validates the package matrices for the mapped pins and records any capacitance sign conversion and the source SHA-256. The package converter accepts scalar `[Pin]` and `[Package]` values and local lumped `[Define Package Model]` matrices with pipe comments. External `.pkg` lookup and distributed package sections are unsupported.

The package uses one branch for each merged rail pin group. Multiple board pins in a group must already share a board node. Rail branches with zero DC resistance use the board bias. The die clamp biases a rail behind nonzero series resistance. Scalar shunt capacitance uses the buffer’s pulldown reference, and a coupled package with separate ground banks uses circuit ground for its shared matrix reference.
The internal `ChannelNetlistSolver` uses the planner's lowered experiment for timing, allocates SPICE nodes and compiles one IBIS model per step through `@tscircuit/ibis-to-spice`. It thins the converter's `VKU` and `VKD` piecewise-linear sources before publishing the node map, ideal electrical elements and compiled buffers with the IBIS assembly evidence. Thinning uses the vertical error of linear interpolation between retained knots, in dimensionless coefficient units. On each monotonic segment it splits at the first knot with the largest error until every knot is within tolerance.
`ChannelNetworkAssemblySolver` uses the copper geometry, extracted RLGC matrices and channel netlist to assemble a coupled ladder with via and oblique corrections and emit a SPICE deck.
`ChannelTransientAnalysisSolver` invokes ngspice through the injected solver port and publishes complete raw-vector captures.

```mermaid
flowchart LR
  source["Board · Circuit JSON and IBIS sources"] --> plan["pipeline: channel planning, package admission and declared aggressor states"]
  plan --> manifest["Transient channel simulation plan manifest"]
  plan -->|"Experiments"| sections["board: scoped copper, straight sections and reference planes"]
  sections -->|"Copper"| fields["rlgc: joint quasi-TEM cross-sections"]
  fields -->|"Rlgc"| netlist["simulation + buffers: ideal source groups, electrical nodes, compiled IBIS buffers and probes"]
  netlist -->|"Netlist"| network["simulation: coupled ladders, shared direction groups for oblique and crossing samples, via corrections, one deck"]
  network -->|"Deck"| transient["simulation: independent ngspice transients in bounded batches"]
  transient -->|"Capture"| output["pipeline: planning-order captures and the sealed artifact ledger"]
  plan -->|"no channel simulations"| output
```

Module boundaries remain enforced by `check:modules`: modules import one another
through their index, imports are acyclic, and only adapters import
Node facilities. The type-only `model` module may be imported by any module
and has no internal dependencies outside its own directory. Each solver publishes its files separately from the domain record. The root
collects the files in stage order, rejects path collisions, and seals the ledger
in sorted order. Channel simulations have separate
artifact prefixes.

`board` owns board validation, the copper scope, route sections and board drawings;
`buffers` owns vendor source bytes, pin/model selection and package assembly;
`extraction` owns cross-section field solves, route lines, pair coupling and matrix
checks; `simulation` owns declarations, electrical sources, node identity, the routed
deck and ngspice; `observation` reads native ngspice vectors; `solver` validates
native runs. `adapters` supplies explicit filesystem/process IO.

`buffers/package-model.ts` parses local IBIS package definitions;
`package-matrix.ts` validates the complete matrices and reduces unused floating
pins; `coupled-package.ts` emits the coupled lumped pi circuit. Admission runs
during channel simulation planning, before extraction. Assembly records selected matrices,
original self terms, unused pins, merged rail associations and the termination policy.
Unlisted pins follow the IBIS scalar hierarchy or implicit merged rail bus rules.
Core only checks declaration/model bindings, capabilities and routing. The converter still
supplies die buffers with its package omitted; the pipeline must then realize
the selected vendor package.

Tests use TSX for board reproductions. Synthetic engine responses exercise parsing
and drawing only; they are never claimed as native solver evidence.

The runtime imports the shared circuit-json schemas. Local validation must build the sibling RFC branch until circuit-json#983 is released. No absolute local dependency links are committed. TSX tests and examples use the built core directly.

Core#5286 emits JLC preset plating (0.018 mm), preserving explicit imported stackup plating; routed vias require it. RFC pours request ground escape routing with `unbroken`; the differential example uses manual paths and retains its original autorouter reproduction. Branches are supported when each trace ends on a pad or on a route point of another routed trace of the signal, including port-to-net traces; the source graph joins such a branch at the far port of the trace it lands on, while SPICE nodes come from copper positions. Traces with more than two ends, landings partway along a segment or on an unrouted via layer, and cycles remain unsupported.

## RLGC in the routed pipeline

`TransmissionLineRlgcSolver` calls `calculateRlgc` for each unique routed cross-section. The route network consumes the resulting capacitance, inductance and loss coefficients when distributing electrical energy across cells. The routed root publishes its artifacts once all channel simulation stages complete.

## Routed coupling

`board` admits candidate nets within the scope radius. A simulation's
`nearby_copper_inclusion_distance` takes precedence over `nearbyGapMm`.
With neither specified, the farthest two points of a bounding rectangle
are opposite corners. Use the diagonal of the outline bounds, or the
declared width and height for rectangular boards without an outline.
Missing dimensions require a caller distance. This assumes copper stays
within the board. Layer adjacency and net association still apply.
The search describes geometry and carries no electrical error guarantee.

All modes calculate pair values from the joint section matrix.
This includes shielding by other wires in the same section.

```mermaid
flowchart LR
  board[Physical routed copper] --> cap[Board candidate-net admission and reference slicing]
  cap --> joint[Solve full parallel section]
  joint --> ladder[Simulation route-arc energy assembly]
  ladder --> native[Bounded native transient runs]
  native --> verdict[Candidate capture, unqualified]
```

## Inspectable routed compiler

Stage classes live with their domain knowledge. The plan solver lowers each declared run once. Each later stage reads the
experiment returned by the previous stage and adds its own result. The entire
`pipelineDef` exists before planning starts; no step creates stages at runtime.
`RoutedStageSolver` steps each compile-only algorithm one domain item at a time.
The transient stage starts up to four independent simulations per async step
by default with the built-in adapters. Injected runners default to one. The pipeline's
`SolverContext.maxConcurrentRuns` can override either limit. The stage announces
starts and accepts results in planning order. It counts every started invocation
and publishes an immutable array when all items succeed. The stage is a
`BaseSolver` with flat debugger rows.
The single `routedStages` tuple supplies the debugger order, tests, artifact
manifest and generated docs below.
Regenerate with `bun scripts/document-routed-stages.ts`.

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
  s4["ChannelNetworkAssemblySolver<br/>Join coincident contacts with independent zero-volt constraints and assemble one deck at a time"]
  s5["ChannelTransientAnalysisSolver<br/>Run a bounded batch per async step"]
  board["Board"] --> s0
  s0 -->|"Experiments"| s1
  s1 -->|"Copper"| s2
  s2 -->|"Rlgc"| s3
  s3 -->|"Netlist"| s4
  s4 -->|"Deck"| s5
  s5 <-->|"await RunSolver"| engine["local native ngspice"]
  s5 -->|"Capture"| output["Inspection and sealed artifact ledger"]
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

`TransmissionLineRlgcSolver` owns its geometry-keyed BEM cache; completed snapshots contain
numeric coefficients without Maps or frequency callbacks. `routedSimulation`,
its bulk `extractRoutes` loop and caller-owned field cache are deleted. Segmentation
and ladder generators retain one canonical algorithm, also drained by existing
numerical primitive callers. Network stepping creates one route run's cells;
its final step assembles the coupled global matrices, oblique/via terms and deck.
One BEM solve is atomic. Route-arc energies store the nonzero entries integrated
from common slices across the R/L/skin/C/dielectric matrices. A non-dominant
shunt can require a dense modal realization.

Coupled series resistance uses a normalized reciprocal multiport. For
`S = diag(sqrt(Rii))`, its auxiliary node voltages are `x = S I`, its
unit-diagonal conductance matrix is `S^-1 R S^-1`, and opposite VCCS stamps
enforce `V = R I`. This congruence preserves signed mutual resistance and
passivity without dense inversion. Uncoupled rows use ordinary resistors.
The former zero-volt sensors and series CCVS chains lost numerical accuracy
at near-zero Foster voltages on large, weakly anchored neighbour networks.
Replacing that realization deliberately changes routed deck bytes and their
pins; field coefficients, loss poles, topology and solver tolerances stay fixed.

Causal skin loss uses one coupled layer. Every Foster pole scales the
same matrix, so `Z(s) = z(s) S`. Rows without mutual terms keep scalar R || L pole
stages. Coupled rows share one normalized multiport: a series VCCS carries
`I = x / sqrt(Sii)`, the auxiliary KCL is `sum_j Sn_ij u_j = V / sqrt(Sii)`, and a
grounded unit Foster stage sequence gives `u = z(s) x`. The former per-pole multiports
and `K` layers stacked nine copies of the coupling graph, which caused 8.9M LU fill
on the DDR3 deck. Those auxiliary rows have no diagonal, so routed decks set
`pivrel=0.1`. `klu_refactor` reuses the pivots chosen on the first transient
iteration, and the default `1e-3` lets the first time point fail. The profiling that
found this is in PR #84.

The ladder uses one pole set for both skin and dielectric loss. The five-pole
fit spans 20 MHz to 2.5 GHz. It covers edges whose doubled bandwidth estimate
(`2 × 0.35 / fastest rise time`) is at most 2.5 GHz, switching IBIS patterns
with a period of at most 50 ns and a longest hold of at most 25 ns. Repeating patterns count runs across the
pattern boundary. The existing nine-pole fit is used outside these bounds and
for independent square-wave sources. Both sets have positive Foster branch
weights and negative real poles. The dielectric correction uses the selected
set so each fit matches the field capacitance at the declared material frequency.

Each dielectric relaxation pole for a diagonally dominant shunt uses one
series RC branch per terminal. The resistor voltage is the terminal voltage
filtered by `s / (s + rate)`. The branch carries the self current, and
voltage-controlled current sources apply the signed mutual coefficients to
the filtered voltages. In exact arithmetic the admittance is
`rate * D * s / (s + rate)`. For coupled terminals, the deck writes the
resistance and capacitance as expressions using a shared time constant and a
diagonal conductance equal to the sum of the serialized coupling magnitudes
and nonnegative ground conductance. This preserves diagonal dominance and
the common time constant in the serialized model.

Completed domain values are copied and frozen. Only the root folds the six stages'
`Produced` artifacts into `ArtifactLedger`; runtime timings stay in `stats`.
Original assumptions, coupling decisions, reference omissions, external ports,
model provenance, node maps, via/oblique policies and deck evidence remain visible.

The site's `Step` input starts at 0 for the initial board, then synchronizes to
stages 1–6, matching table rows 01–06. Entering a number
selects that retained stage until the next pipeline advance. Each flat stage
retains its last completed channel simulation's domain solver and final drawing; selecting
an earlier stage never recomputes it. Each domain solver draws its physical input
before its first step. Stage wrappers construct that domain solver when the inputs are ready,
and root transitions preview the incoming immutable input before the next step.
Fields preview the first physical cross-section without solving coefficients.
Pending transients show the board with probe marks and empty plot axes; curves
appear only after complete samples arrive. Future stages whose inputs are
incomplete draw the selected copper in neutral grey, and a problem with no planned
channel simulations shows the whole board with one quiet line. Values outside 0–6 are clamped silently; clicking
a table row also selects that stage. Selection lives in fixture component state.
The page starts with this input and the debugger; local asset loading remains,
while only blocking load, backend and solver errors appear inline.

Every stage draws in board millimetres, y up, inside one fixed camera per problem
(`routeView`): the selected copper and its endpoint parts (a large package only near
the copper), plus a pane slot on the side that brings the camera nearest 1.6:1. Every
stage and every failure shares that camera; failure reasons are written in the pane.
Nets are coloured by electrical connectivity, one hue per net, and a differential
channel's two legs are two shades of one hue. Channels, bit periods and pairs come from
`simulation_pcb_driver_receiver_channel` records. Copper keeps its real width, and its layer is in the stroke: top solid, inner
layers hollow, bottom dimmed. Each stage draws what it produced:

| Stage | Board | Pane |
|---|---|---|
| Transient channel simulation plan | selected nets, drivers as dots, receivers as rings | each net's routed length, to scale |
| Sections | sections in two tones of the net's hue, the route cut this step cased white, uncut copper grey | the same partition unrolled per net |
| Fields | solved copper coloured by Z0, an amber cut at the slice on screen | that slice's stack at one mm scale, Z0 of selected conductors, coupling bands sized by k, the Z0 scale |
| Channel netlist | compiled parts outlined, ▶ at drivers and ◁ at receivers along the trace | each net with its buffer glyphs |
| Network | coupling bands between parallel sections (width grows with k), cell ticks, modelled vias | cells and coupling unrolled per net |
| Transient | probe marks | an eye folded every two bit periods when the capture is long, else the window from the first activity; IBIS Vinl–Vinh of single-ended receivers as a band; above six far-end probes an envelope plus the worst curve; amber hatching while ngspice runs |

Only Z0 values, axis ticks, strip names and lengths, and a failure reason are written;
silkscreen text never reaches the picture. Every net, mark and curve carries its net
label, so the site can link them on hover.

`src/board/board-picture.ts` puts the real board under that drawing. `circuit-to-svg`
renders a dimmed top view (soldermask, pads, silkscreen lines) of only the records
near the camera, through a `viewport` equal to it. The overlay is graphics-debug's own
SVG, cropped by `viewBox` to the camera frame it finds in that SVG, so objects outside
the camera never move it. Both layers are letterboxed in the same box. The site
stacks the two layers; ctrl/⌘ + wheel zooms 1–20× and dragging pans, and after a
pause the visible region is re-rendered with labels at the same size. Hovering a
labelled object dims the others and names it. Stage drawings are cached per solver
state. Only the site, scripts and tests import the module, so `circuit-to-svg` stays a
development dependency outside the library bundle. Display sampling caps object counts;
numerical inputs and native samples remain complete.

`ChannelTransientAnalysisSolver` awaits one `solver.invoke` call in `_stepAsync`. Its
self-contained `.save` + `.tran` deck keeps KLU and Gear in native batch ngspice.
Native batch emits ASCII raw vectors (`SPICE_ASCIIRAWFILE=1`). The reader converts
each sample field directly into its declared vector. Diagnostics, finite
samples, start and final simulated time are checked before publishing a capture.
If a batch fails, the stage stops at the first error in planning order and signals
cancellation to later runs. Built-in adapters honor the optional `RunSolver` abort
signal. The native runner and middleware share a process queue with
`max(1, min(4, availableParallelism() - 1))` slots when the middleware uses the
built-in runner. An explicit `maxConcurrentRuns` gives an adapter or middleware
its own queue. A browser disconnect withdraws queued work or terminates the
active ngspice process. Each native run has an isolated workdir and sets
`OMP_NUM_THREADS=1`. Large DDR3 transients remain
unverified. Completion is candidate evidence without independent convergence
qualification.

Async stepping uses solver-utils PR #62 at `127f17012c7c391005254993864b26801f418249`
through an integrity-locked pkg.pr.new URL. Switch to a release after #62 ships.

```mermaid
flowchart LR
  subgraph planner["TransientChannelSimulationPlanSolver"]
    packages["Validate IBIS package matrices"] --> prepare["Prepare channel and aggressor states"]
    prepare --> traces["Identify extracted trace contacts"]
    traces --> groups["Group ideal source contacts"]
    groups --> paths["Map ordered driver-to-receiver paths"]
  end
  board["Circuit JSON and channel declarations"] --> planner
  ibis["IBIS sources"] --> planner
  planner --> geometry["CopperGeometryExtractionSolver"]
  geometry --> transmissionLineRlgc["TransmissionLineRlgcSolver"]
  planner -->|Scoped board, trace contacts, receiver paths, supplies, passives, reference, run controls and IBIS sources| netlist["ChannelNetlistSolver (internal)"]
  netlist --> checks["Allocate nodes and check channel contacts and paths"]
  checks --> spice["Compile one IBIS model per step"]
  spice --> switching["Thin IBIS switching breakpoints"]
  switching --> netlistOutput["Channel netlist and IBIS assembly"]
  geometry --> network["ChannelNetworkAssemblySolver"]
  transmissionLineRlgc --> network
  netlistOutput --> network
  network --> deck["SPICE deck"]
  deck --> transient["ChannelTransientAnalysisSolver · bounded batch"]
  transient --> capture["Raw-vector captures in planning order"]
  planner --> manifest["Transient channel simulation plan manifest"]
```

```mermaid
stateDiagram-v2
  [*] --> Ready
  Ready --> Planned: TransientChannelSimulationPlanSolver
  Planned --> GeometryReady: CopperGeometryExtractionSolver
  GeometryReady --> FieldsReady: TransmissionLineRlgcSolver
  Planned --> NetlistReady: compile the only model and publish in one step
  Planned --> CompilingModels: initialize a multi-model netlist and compile its first model
  CompilingModels --> CompilingModels: compile the next IBIS model
  CompilingModels --> NetlistReady: compile the final model and publish the netlist and IBIS assembly
  Planned --> Failed: invalid experiment or IBIS sources, missing contacts or reference, unsupported route or soldermask, or model 0 conversion failed
  CompilingModels --> Failed: IBIS conversion failed
  GeometryReady --> Failed: invalid cross-section geometry or stackup data
  Ready --> Failed: invalid input, conflicting IBIS model selections, invalid package matrices or undeclared aggressors
  FieldsReady --> NetworkReady: channel netlist and copper geometry available
  NetlistReady --> NetworkReady: routed RLGC matrices and copper geometry available
  NetworkReady --> DeckReady: ChannelNetworkAssemblySolver
  NetworkReady --> Failed: invalid network inputs
  DeckReady --> CaptureReady: ChannelTransientAnalysisSolver completes ngspice and reads the raw vectors
  DeckReady --> Failed: first planned run or capture error cancels later runs
  CaptureReady --> [*]
  Failed --> [*]
```

## 2D RLGC calculation

The internal `calculateRlgc` function in `src/rlgc/` calculates the per-unit-length matrices in input conductor order.
Capacitance (with dielectrics and in vacuum) is in F/m, external inductance is in H/m and DC resistance is in Ω/m.
For frequency `f` in Hz, multiply the dielectric loss coefficient (F/m) by `2πf` for conductance in S/m.
Multiply the skin resistance coefficient (Ω/m/√Hz) by `√f` for the high-frequency skin contribution in Ω/m.
The calculation also returns the conductor-only skin coefficient, obtained with fixed reference planes.

Interfaces in a half-space extend by the requested number of cross-section spans. Between two reference planes, padding is measured in the lateral field decay length (plane spacing divided by π). The region keeps every planned panel; dense field memory grows with the square of the panel count.

```mermaid
flowchart LR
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

The native adapter waits for the executable to exit. The legacy caller-specified timeout and its dedicated diagnostic were removed. IBIS source validation continues to check paths and reject non-IBIS data. The previous byte-size limit was removed.

### Cosmos development backend

`vite.config.ts` installs `createSolverMiddleware` in Cosmos's Vite renderer.
The Cosmos UI listens on 127.0.0.1:5000; the renderer and API listen on
127.0.0.1:5050. The plugin's config hook overrides Cosmos 6's inline wildcard
host. The renderer URL is explicitly IPv4 loopback, matching the API's Host and
Origin checks. `createHttpSolver` is a browser-safe adapter inside `adapters`;
it adds no Node imports to the fixture graph.

```mermaid
stateDiagram-v2
  [*] --> validate: POST /api/run-solver
  validate --> rejected: invalid JSON / solver / paths / flags / origin
  validate --> queued: accepted request
  queued --> running: a solver slot is available
  running --> completed: result and output files
  running --> failed: native error
  completed --> [*]: release slot and clean temp directory
  failed --> [*]: release slot and clean temp directory
  rejected --> [*]
```

Version probes share the queue with simulations. Middleware with an injected
runner or probe uses its own queue to admit requests and probes. The request cannot
override tools or cwd. Local asset reads
are limited to the four known example IBIS filenames under `IBIS_MODEL_DIR`
and the AM3352 DDR3 sample board. `SI_DDR3_BOARD` selects an override at startup.
The backend resolves asset paths and reads the files at runtime.
