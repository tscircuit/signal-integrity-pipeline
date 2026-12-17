# What a routed capture can tell you
## Which matrices pass

A 2 × 2 loss matrix with diagonal entries 1e-24 and 1 and mutual
entry 2e-10 has negative determinant. Adding 1e-9 to both normalized
diagonal entries during validation used to hide this. The check now
uses the actual normalized matrix, rejects negative pivots, and allows
an exact lossless null space only with zero remaining coupling. Floating
point cancellation near singularity can cause rejection. After symmetric
projection we require symmetry. The unprojected boundary solve still
has a 1.5% raw transpose mismatch guard. That engineering screen is
neither a physical constant nor an error bound on the waveform.

For boundary elimination, compare a pivot after k multiply/subtract
updates with the original column magnitude times
`2 k u / (1 - 2 k u)`, where `u = Number.EPSILON / 2` is the rounding
unit. This uses the product roundoff scale for 2 k operations.
It removes the absolute 1e-20 threshold. It cannot bound growth during
elimination or certify conditioning. The column scaling test spans
1e-30 to 1e30, with singular controls at each scale.

## What reaches the SPICE deck

Route integration keeps positive-length intervals between distinct cuts.
For the sparse series and shunt matrices, only an exact zero means an
absent coefficient. Previously a mutual capacitance below 1e-23 F could
disappear even if it was half the self capacitance. Absolute cutoffs also
affected resistance, inductance, dielectric states and modal weights.
The regression scales a two-conductor matrix by 1e-26 while holding its
coupling ratio at one half. This checks deck construction only.

If an energy matrix needs modal decomposition, a negative pivot or a
coupled zero pivot raises `electrical_input`. A passive two-port with zero
self energy and nonzero mutual energy would have a negative determinant.
Even roundoff can cause rejection close to a singular matrix. The solver
does not repair it by removing a mode. SPICE serialization still rounds
coefficients to 12 significant digits and ngspice has finite tolerances.
Keeping a term in the deck does not guarantee a measurable voltage change.

## Reference coverage

No reference plane is inferred from a nearby pour by default. The old 2 mm
limit had no general physical basis. A trace crossing a void or a via
opening can therefore stop extraction. Inspect the reported location.
A missing return stitch is a separate error.

To study a known local gap, supply a positive `referenceEdgeLimitMm`.
This permits a displaced infinite plane only where direct coverage is absent.
The distance combines the vertical and lateral gaps by Pythagoras and must
stay below the declared limit over the interval. The limit is an explicit
modeling choice, not a bound on voltage error. Check the extracted
`lateralGapMm` values, pour IDs and warnings. This cannot solve a slot,
plane resonance or return-current detour. A via with a missing reference
has no assigned reference height and cannot qualify a return loop.

## Material frequency

Relative permittivity depends on frequency. Use the characterization
frequency from the material data in `pcb_stackup`.
One frequency applies to all laminate and mask values. If they were
measured at different frequencies, supply a consistent set before running.

Each dielectric relaxation branch contributes frequency-dependent
capacitance. The route ladder subtracts their summed capacitance at the
declared frequency from the static term. Adding the branches back then
recovers the extracted capacitance at that frequency. The previous 1 GHz
choice now belongs only to synthetic examples. A reference outside the
20 MHz to 2.5 GHz reduced band needs the wide fit. Outside 10 MHz to
5 GHz the run fails. This anchors the assumed dispersion model. It does
not establish the broadband behavior of a particular laminate.

## Required inputs

For a single solve, declare the supply and corner. The solver reads
[material data](../README.md#required-physical-inputs) only from Circuit JSON. Missing or ambiguous data raises a `stackup` diagnostic
during planning.
The plan records those choices and the interpolation tolerance. A raw
`stackupFromCircuitJson` result preserves missing conductivity as unspecified.
Geometry extraction requires `electrical_conductivity_s_per_m` on every copper layer. A direct cross-section
calculation requires conductivity on every conductor and plane. The Wheeler
gradient uses a reference conductivity for units. Its square root cancels
between the wall displacement and the conversion back to ohms.

The historical examples below use [explicit synthetic inputs](../tests/fixtures/synthetic-materials.ts)
unless a row specifies another choice. They preserve the earlier 0.001
coefficient tolerance for comparisons. New calls retain all knots if the
tolerance is omitted. Previously implicit typical runs now include die
vectors. Deck lengths, hashes, manifests and capture columns change.
The board drawing retains the physical probes so internal rails cannot
hide receiver signals inside the multi-curve envelope.



Use the voltages to compare routing choices, estimate threshold crossing times,
or inspect ringing and crosstalk under the declared stimulus. A successful run
means the pipeline accepted ngspice output. It gives no bit error rate,
standards compliance verdict, worst-case timing margin or hardware correlation.
All modes return `candidate-unqualified`.

## Choose one setting

Pass `accuracy` on the board input to `RoutedPipelineSolver`. Standard and refined run
one transient per declared simulation. Checked runs three. Start with standard for iteration.
Repeat close decisions with refined and keep all physical inputs identical.
This changes the foil model as well as numerical resolution.
Use checked to isolate step and spatial sensitivity.

| Numerical choice | `standard` (default) | `refined` |
|---|---:|---:|
| Base panels per conductor edge, including oblique solves | 12 | 18 |
| Target ladder cells per fastest edge before long-route adjustment | 10 | 20 |
| Maximum time step | Smallest of bit time / 100, edge time / 20 and duration / 2 | Half the standard limit |
| Skin and dielectric loss fit | 5 poles if eligible, otherwise 9 | 9 poles |
| Parallel coupling screen | All wires in each scoped parallel section | All wires in each scoped parallel section |
| Through via with round openings | Field, 8 subdivisions | Field, 12 subdivisions |
| Return foil | Infinite thickness | Finite when reference diffusion times agree |
| Relative, current (A), voltage (V) tolerances | 1e-4, 1e-9, 1e-6 | 1e-5, 1e-12, 1e-8 |

Standard checks the shortest repeating period and twice the longest hold,
including a hold spanning the repeat boundary. A ten-bit word at 100 Mbps
repeats at 10 MHz even if no run exceeds two bits. It gets the wider fit.
Writing `010101` instead of `01` keeps the same fit. A switching nonrepeating input or an independent
square source also uses nine poles. Five poles require an edge of at least
280 ps. The conductor crossover no longer selects the pole count because
the circuit now interpolates that transition directly.
The [loss fit](loss-fit.md) records the equations, numerical budgets,
regeneration procedure and measured approximation errors.

The mesh adapts to geometry. Integer cell rounding can leave a short segment
unchanged. Finer meshes use more memory and time. Tighter
tolerances may slow convergence. Both use Gear integration of order at most two.
Solver tolerances control numerical iteration and do not bound receiver error.

## Read the evidence

1. Save the input, ngspice version, plan manifest with model hashes and
   generated deck. Check `compiled.evidence.warnings`, `materials`,
   `mask_thickness_source`, `coupling`, `transitions` and `capped_skin_cells`.
   Inspect `options`, `cells`, `maximum_cell_delay_s` and `loss_poles` to see
   what actually ran. The fixed JLC label alone cannot identify a board stackup.
2. Match probes by name and source port. Compare the same time window and
   threshold, with the same stimulus phase, offsets and receiver load.
   Use each capture's own `timestampsSeconds` and `voltageLevels`. Adaptive
   samples do not line up by index. Interpolate between adjacent samples
   for crossings and check for repeated crossings.
3. Compare peak, trough, crossing time and quiet-line excursion against your
   voltage and timing budgets. Inspect sample gaps before trusting a peak.
   Endpoint coverage alone can miss a missing interval in a custom runner.
   If refinement changes a decision, keep it unresolved and check against a
   finer model, independent solver or measurement. Agreement can still reflect
   a shared modeling error.

## What refinement cannot fix

| Assumption or shortcut | What can go wrong |
|---|---|
| Straight sections use quasi-TEM 2D fields. All scoped wires in each parallel section share a field solution. | Multiple weak aggressors can add up across sections. Changing the copper scope changes the physical problem. |
| Only an explicit edge limit allows displaced infinite planes. Coplanar pours lack finite lateral shielding. Oblique corrections add selected capacitive couplings only. | Split returns, coplanar shielding and magnetic coupling around bends can be wrong. |
| Vias, stubs and pads use lumped estimates. An unresolved reference transfer stops assembly before ngspice. | Review each transition and warning. Dense via fields and return currents need an independent 3D check. |
| Field references are ideal. The caller selects supply impedance and IBIS corner. Packages are lumped. Some external neighbours have open or ideal terminations. | Supply bounce, plane resonances, temperature and process extremes can change the eye. |
| Rectangular foil, declared roughness, no etch taper. | Include measured values in the stackup. |
| Five-pole fit spans 20 MHz–2.5 GHz. Nine-pole fit spans 10 MHz–5 GHz. Neither validates the entire stimulus spectrum. | Check fast edges and long patterns against the fit bands. More poles cannot recover missing material data. |
| The example tolerance is 0.001. | Set `ibisSwitchingCoefficientTolerance: 0` separately to test sensitivity to breakpoint thinning. |

### When weak neighbors add up

In the three-microstrip TSX example at 5 mm spacing over a 0.4 mm board,
the adjacent pairs each measured 0.482% normalized coupling. Individually
both fell below 0.5%. Together they reached 0.964% at the middle wire.
All modes keep all three wires together even at 16 mm spacing. The former
standard mode separated them at 16 mm, removing the off-diagonal terms.
A pairwise percentage cannot bound the voltage seen by a receiver.

On ohmx-box the three-wire TSX test required three distinct field solves
per standard case before this change and one afterward across five
geometries. At 16 mm spacing the field stage alone took about 49 ms
before and 48 ms after in one run. These times exclude the transient.
`isCoupled` records joint inclusion. The normalized mutuals come from
the same matrix as the ladder input and can include shielding.

Joint solves can save work for nearby wires but cost more time and memory
when many distant wires share a section. All modes still depend on the
scope radius, reference slicing, oblique approximations and the separate
small-coefficient cutoffs during circuit assembly.

On ohmx-box two 8 mm traces 6 mm apart on a 0.4 mm board gave 0.041%
normalized mutual capacitance and 0.229% normalized mutual inductance.
In a refined 50 Mbps, 40 ns run with the SN74LVC1G04 models, pattern
01 and a 32 mm scope, the old screen split the pair. The peak of
`VICTIM_0` changed from 1.657 to 2.259 mV when solved together.
This is a simulated sensitivity to inclusion, with no measured reference.


## A mixed result on a small board

Local ngspice 47, two parallel traces from `tests/fixtures/routed-visual.tsx`,
400 Mbps, 4 ns, synthetic 3.3 V IBIS data, 1 mm scope. The native adapter
replaced the fixture's drawing-only runner. The last column is a local
sensitivity experiment using 24 panels, 4× ladder density and a quarter
time step with refined tolerances and nine poles. It is not a public mode.

| Observation | Standard | Refined | Finer comparison |
|---|---:|---:|---:|
| Ladder cells | 6 | 10 | 20 |
| Maximum step | 16 ps | 8 ps | 4 ps |
| Samples | 334 | 847 | 1185 |
| DATA_0 maximum | 3.57677 V | 3.57184 V | 3.57111 V |
| VICTIM_0 minimum | −163.08 mV | −164.79 mV | −165.12 mV |
| VICTIM_0 maximum | 287.10 mV | 287.51 mV | 286.88 mV |

The data peak moved closer to the finer result, while the positive victim
peak moved farther away. Several settings changed together. This exercise
measures sensitivity to numerical choices and supplies no physical ground truth.

### Angled traces

Both stages use the same direction grouping. Equal unit vectors rounded
to seven decimal places enter the parallel sweep. Different keys enter
the oblique candidate search subject to scope, layer and contact rules.
This removes a separate angle sine cutoff of 0.000001. On ohmx-box the
TSX angle-gap fixture offsets a single endpoint by 4 nm over 8 mm at
0.5 mm spacing. The old model omitted the pair entirely. The oblique
model now adds 199.6 fF at the closest nodes. This is a synthetic
classification check. Direction rounding remains a geometry convention.
Crossing that boundary still changes distributed electric and magnetic
coupling into a lumped capacitance, which can distort timing and far-end
crosstalk on long, nearly parallel traces.

For nonintersecting projections, allocate equal lengths on both traces,
centered on their nearest points and shifted inwards at the ends.
At each sample, project onto the **finite** opposite segment. Integrate
the parallel-section mutual capacitance at those separations. Average the
two directed integrals so interchanging the sampling direction cannot
double the charge. This symmetric average is a model assumption, not a
field identity. The nearest spacing in the record locates the encounter.

Use the field solver's four-point Gauss–Legendre rule on each interval.
Its nodes are the roots of the fourth Legendre polynomial, with weights
that integrate polynomials through degree seven exactly. Standard,
refined and the checked spatial trial use one, two and four intervals
per wire. Projection at an endpoint can create a kink. Compare resolutions
before trusting a near-contact result.

On ohmx-box the 0.3501 mm TSX closest-approach fixture gave 23.85 fF
holding the gap constant over the allocated length. Integrating gave
8.8551, 8.8658 and 8.8649 fF for one, two and four intervals, with
8.8649 fF at 16 intervals. The boundary mesh stayed at 12 panels.
This checks quadrature on this shape only. We have no physical error
bound for replacing an angled field by parallel sections.

Allocate length before solving. Parallel sections and nearer encounters
consume each wire's available length against the other trace. A zero
length contributes zero capacitance regardless of the field. Retain its
record and skip its solve. For each wire the subtraction is end minus
start minus used length. Treat a remainder within one relative floating
point spacing per operand as unresolved, using
`Number.EPSILON * (abs(end) + abs(start) + used)` in mm. Both wires must
resolve the length. This screens cancellation in the final subtraction,
without claiming a bound on earlier geometry errors. On the tuned pair
it removes a 4.44 × 10⁻¹⁶ mm remainder. There is no longer a separate
10⁻²³ F cutoff.

Before varying the spacing, running `routeOblique` four times on the same prepared
`routeTunedPair()` fixture took 4.07–4.40 s per call before and
0.38–0.41 s after. Unique solves fell from 319 to 25 and both versions
emitted 69 capacitors. This excludes board preparation and ngspice.
With varying spacing, a standard run of the same fixture on ohmx-box
needed 271 distinct solves and spent 3.88 seconds in the field solver.
The nearest-first allocation remains approximate. There is no longer a
length cap of twice the reference gap divided by the angle sine.

## Check the stimulus before interpreting a flat trace

On the same layout with the locked SN74LVC1G04 model and pattern `01`,
4 ns at 400 Mbps ended before a full output swing. Extending that case to
40 ns triggered the converter's overlapping-edge rejection. At 50 Mbps for
40 ns, the data peak was 3.58909 V in standard and 3.58936 V in refined.
The runs took about 0.39 s and 0.67 s locally, including pipeline work after
rendering. These are single-run timings. A valid capture can still be too
short to answer the engineering question.

#### Different layers with intersecting centre lines

For a point a distance x along a straight trace from the crossing,
its perpendicular distance to the other infinite centre line is
`abs(x sin(angle))`. Integrate the parallel section mutual capacitance
per metre at that separation over the allotted length of the shorter
trace. The plane slice comes from the earlier layer in stackup order.
This assumes one local environment across the crossing. A tie in length
uses the smaller end distance. Trim the arms equally around the crossing
until an endpoint limits one arm, then give the rest to the other arm.

The integration uses the existing panel count per nonempty arm. Space
boundaries uniformly in `asinh(x sin(angle) / dielectricGap)` to resolve
the central region where lateral separation is below the vertical gap.
Weight each midpoint by its physical interval length. This adds up to
two field solves per panel before caching for each crossing.

On ohmx-box the 0.15 mm right-angle TSX crossing in
`tests/simulation/route-oblique/broadside.test.tsx` gave 263.82 or
243.98 fF depending on declaration order under the old constant-spacing
rule. Both orders now give 75.73 fF. Holding the boundary mesh at 12
panels and increasing only intervals per arm to 24 and 96 gave 75.93 and
75.99 fF. The 0.34% change from 12 to 96 measures integration sensitivity.
Physical error is unknown. There is no correction for the other trace's
finite ends, changes to isolated self capacitance, or magnetic coupling.
The capacitor stays at the nearest ladder nodes. The two integration rules differ at an endpoint. Moving a crossing
past an endpoint can still cause a discontinuity.

### Which vias carry return current?

For a ground-to-ground reference change the solver checks layer span and
coverage at the stitch center by each specific reference pour. A second
island with the same net name does not establish connectivity. This requires
unique Circuit JSON pour IDs. Separate pours joined by an unmodeled bridge
may be rejected. A single connected polygon can still have a narrow neck
or a long slot detour that the ideal-plane calculation ignores. An
unresolved transfer raises `supply_reference` with the signal via ID. It solves all eligible
parallel posts in the extracted geometry with equal plane potentials. When the signal overlaps the
reference gap in the same direction, `planeSpreading: true` indicates
an infinite parallel-plane estimate. The magnetic field of a vertical post
falls as 1/r across the gap. Its energy gives a logarithmic kernel with
one total current and 4, 6 or 8 sine/cosine pairs per barrel. Each
pair represents an angular variation of current around the wall.
A rotation mixes the two coefficients of each pair without discarding
any information. The orders come from half the via mesh subdivision
count. This keeps roughly the original number of unknowns and retains
both directions at the highest order. Mesh choice is numerical. It
does not imply a physical cutoff. The solve sets the nonconstant
potential coefficients to zero through the selected order.
One unit of potential difference
drives all returns together. The reciprocal of total signal current
times the magnetic prefactor gives the external inductance.
Current can concentrate on facing walls. This high-frequency approximation
does not adjust barrel resistance for proximity or model current diffusion.
The distance scale cancels in each closed loop. Exterior leads contribute
separate free-space self inductances. For partial overlap the solver
subtracts the common interval's free-space filament contribution and
adds the logarithmic estimate over that interval only. Unmatched return
lengths keep their filament terms. This approximation makes the full-span
limit continuous. It does not solve the lateral current injection at an
internal trace. Disjoint or opposing spans use the filament integral. Normalizing
by signal current gives fractions for one unit of return current.
Read `returnStitches` for IDs, fractions, center spacing in millimetres
and `vacuumTransitSeconds`. This is the light travel time across that
spacing at the SI speed of light (299,792,458 m/s). For example 30 mm
takes about 100 ps even in vacuum. If this spans the entire fastest
input edge, assembly warns that a static field cannot account for
the travel time. It keeps the post in the solve. Smaller ratios do
not imply validity. The actual plane path depends on the dielectric,
apertures and boundaries, and phase can matter well before that warning.
The model assigns no propagation delay to any stitch. In this case `returnInductanceH`
includes the entire signal span and `inductanceH` is zero. Add them once. Other transitions keep the spreading estimate.
If any adjacent reference is a power plane, a nearby ground post cannot
close a ground-to-power loop. No transfer through actual decoupling
capacitors is inferred. An absent reference, a change of reference layers
without a solved loop, or a transfer between ground and power prevents
deck assembly. Equal mean heights do not establish continuity between
different pairs of planes. Diagnostic extraction still identifies the via
with `unresolvedReturn` and null return inductance. No waveform is produced.
Supply the missing copper geometry or a physical spanning ground stitch.
Power-to-ground transfer through a decoupling network is unsupported.
Signal barrel AC loss uses nine passive skin stages on the outside of smooth
plating. The model omits return post loss, finite plane edges, aperture
distortion of the magnetic field, slot detours, shared currents between
signal loops and cavity modes. More than two adjacent reference surfaces
are represented by mean heights on each side.

**Why include the ninth stitch?** On ohmx-box the six-layer TSX fixture
placed eight grounds along one side at 0.45 to 2.90 mm and one opposite
at 2.90 mm. Swapping the two tied candidates changed the old eight-post
answer from 122.79 to 117.19 pH for a 0.2 mm plane gap. With all nine,
either order gives 116.92810 pH at four harmonic pairs per barrel. The opposite
stitch carries 15.6% of the return. This is a synthetic field comparison.

The solver stores the lower triangle and uses conjugate gradients on
currents summing to zero. Subtracting the mean potential enforces the
constraint. For matrix K and excitation b, the solution maximizes
2bᵀx − xᵀKx. Evaluating this expression as bᵀx + xᵀ(b − Kx) makes
the error quadratic in current error. A relative residual of √(machine
epsilon) targets roundoff in this stationary value for well-conditioned
systems. The solver stops with an error if the energy is nonpositive
or the residual remains too large after one iteration per unknown.

For the previous point sampler on ohmx-box, direct inversion with the cap removed agreed within 8 × 10⁻¹⁴
relative inductance for 9, 16 and 32 returns with 8 and 16 samples,
for both full and partial spans. The larger fixtures use a single row
at 0.35 mm pitch on a 100 mm board. With 128 returns one full-span solve
took 42 ms at 8 samples and 191 ms at 16. Each iteration and storage
scale quadratically in the total sample count. Worst-case time is cubic. At 1,000 returns and
17 coefficients the current triangle alone needs about 1.16 GB per solve. No physical
correlation follows from agreement between two numerical solvers.

For a single return, solve the common gap analytically. In bipolar
coordinates the two round walls are constant-coordinate curves. For
radii a and b, centre distance d and separation u of their coordinates,
`cosh(u) = (d² − a² − b²)/(2ab)`. The potential varies linearly with
that coordinate. Integrating the normal derivative around a wall cancels
the coordinate scale factor and gives `2π/u` for unit potential.
Consequently the gap contributes `μ₀ h u/(2π)` henries. With only one
return, conservation fixes its current. The exterior terms therefore
add their equal-and-opposite loop energy unchanged. The implementation
uses `u = 2 asinh(sqrt((d−a−b)(d+a+b)/(4ab)))` for small wall gaps.

The original ohmx-box two-post check uses a 0.2 mm gap and 0.136 mm plated
diameters. At 0.3 mm center spacing the external two-cylinder solution
`μ₀ h acosh(distance / diameter) / π` gives 0.114273 nH. Uniform current
gave 0.118742 nH (+3.91%). The previous surface solve gave 0.114299 nH (+0.023%)
at 8 samples, 0.114281 nH (+0.0071%) at 12 and 0.114277 nH (+0.0030%)
at 16. The error decreased at each refinement for spacings of 0.3, 0.4,
0.6 and 3 mm. The direct solution removes that mesh error. Multiple returns use the angular expansion described below. This checks round posts in an ideal uniform gap. It does
not establish accuracy for nearly touching walls or a routed transition.

Retained square supply edges also constrain time and route resolution.
The 10–90% interval is 80% of a linear PULSE ramp. A 50 ps fall can therefore
set a 2 ps standard maximum step even for slow data.

### Supply droop and package bounce

Omitting `supplyImpedance` keeps ideal sources and ideal die biases. A
retained source with a DC `voltage` to the channel ground sets the die biases
on its net to that voltage.
When supplied, each inferred supply and each physical DC source directly
across known IBIS references (positive nominal difference) drives series R and L with
optional shunt C across its board terminals. All values must be finite and
nonnegative. Explicit zero R and L isolate package impedance by holding the
board supply ideal and releasing the die biases. Omit C in that case.
A positive shunt capacitance requires a nonzero series impedance. The same values apply to each eligible rail.
Square waves, intermediate regulator nodes and unidentified references stay
ideal. Check which source indices have a `SUPPLY_i` probe before interpreting droop.
Exclude package parasitics from these inputs. The converter connects power and ground through the vendor package
directly, without ideal die biases or zero-volt current-sensing links.
This changes deck text and may change adaptive solver timestamps. Read `compiled.evidence.supply_impedance` and the additional
`SUPPLY_i` probes. These record board voltage, not internal die voltage.

On the 100 Mbps two-trace TSX fixture with SN74LVC1G04 and native ngspice 42,
an illustrative 0.1 Ω, 1 nH feed gave a 3.080 V minimum on a nominal 3.3 V
rail. Adding 10 nF raised that to 3.295 V and changed the DATA peak from
3.780 to 3.683 V. Compare two finite feeds to isolate the capacitor effect,
since enabling the feed also releases the die biases. These are synthetic
sensitivity results. The model omits spatial plane impedance, capacitor
ESR/ESL and regulator dynamics. IBIS switching coefficients retain nominal
bias. Large rail excursions can exceed their useful range.

### Copper foil

Use `rms_surface_roughness` on each copper layer for an RMS height in millimetres.
Omission or zero keeps smooth copper. Positive values use nine poles even
in standard mode. The target is the
[Hammerstad–Jensen conductor loss correction](https://qucs.github.io/tech/node75.html)
using the stackup foil conductivity (58 MS/m on the test coupon).
For mixed conductivities the roughness factor uses the highest value with
a warning. Smooth wall recession still weights each layer separately.
The smooth wall alone gets the DC crossover shift. Up to nine additional
passive stages per strip apply the texture increment without shifting it.
Material values are required as described above. The numerical check samples 201 frequencies
from 10 MHz to 5 GHz at 0, 0.25, 0.5, 1, 2, 4 and 8 µm. Worst relative error
in unshifted real surface impedance was 0.82% against that formula.
This is a fit check. It gives no such bound on phase, shifted loss, total
insertion loss or measured copper. One RMS represents all trace and reference
foil faces. Via plating stays smooth. Do not substitute peak-to-valley Rz.

### Automatic numerical check

Use `accuracy: { mode: "checked", voltageV, timeSeconds }` in place
of the old string `"checked"`. Choose maximum allowed numerical changes
from the portion of your voltage and timing error budgets allocated to
discretization. Both are required, finite and nonnegative. Zero requires
exact agreement for the corresponding comparisons. These tolerances do
not set receiver logic thresholds or setup and hold requirements.
The experiment manifest records the inputs and the check records
`thresholdV` and `thresholdSeconds`, even on an undersampled run.

For example, a numerical allocation of 5 mV and 20 ps gives
`accuracy: { mode: "checked", voltageV: 0.005, timeSeconds: 20e-12 }`.
The historical experiments below used 10 mV and one percent of a bit
unless otherwise stated. At 400 Mbps that was 25 ps. Neither example
supplies a default. The board-wide time limit applies to all data rates.

Checked mode returns the refined capture and a `resolutionCheck`.
The time trial halves only its maximum step. The space trial keeps that
original refined step and increases the field mesh from 18 to 24 panels
and the ladder target from 20 to 40 cells per edge. All three keep the same
nine poles, drive, geometry, solver tolerances and physical assumptions.
The later stages expose triples in base, time, space order. Trial decks and
captures live below `time/` and `space/` in each simulation's artifact tree.
The final view has one entry per declaration and a `resolution-check.json`.

For each probe, linear interpolation on the union of timestamps gives
`timeMaxDeltaV` and `spaceMaxDeltaV` relative to the refined waveform.
Each probe also reports `maxSpreadV`, the largest simultaneous voltage
difference between any two of the three runs. For example, changes of
+6 mV and −6 mV from base at the same instant give a 12 mV spread.
Linear interpolation makes the difference linear between consecutive
knots in the union, so the maximum occurs at one of those knots.
This measures agreement among sampled waveforms. It cannot detect an
error shared by all three runs. The screen reports `sensitive` if the
spread exceeds `voltageV` anywhere or
`decisionChanged` is true for any probe. The latter compares sampled and
which bit centers were missed, whether a quiet signal left its guaranteed band,
and whether an observed opening survives all three trials. A missing
arrival result in one trial invalidates an otherwise present opening.
For aligned signals, `windowLossSeconds` subtracts the shared width
from the widest individual width across the three numerical trials.
Loss greater than `timeSeconds` flags sensitivity even if some
opening remains.
In a synthetic slow crossing a 4 mV perturbation lost 40 ps of a 1 ns bit.
A shared zero width means no usable window across all observed complete bits.
If all three trials lack an opening, agreement alone cannot show a pass.
A 4 mV change from 0.798 to 0.802 V at a 0.8 V limit is sensitive.
The sweep uses each checked probe's `commonWindow` across all three
trials before intersecting corners. It also takes the minimum signed
center and constant-pattern margins across the same nine simulations.
An undersampled or sensitive corner, mismatched duration or failed
rail screen suppresses combined margins and windows. Peak and trough
still describe the three primary captures. This reuses the existing simulations.
`stable` means neither screen flagged a change. Missing start coverage or gaps beyond the requested
step give `undersampled` with no deltas. Roundoff allowance is 1e-8 of the
duration. Use the actual deltas for your noise budget. A delay shift alone can change voltage at
a fixed time. Two discretizations can share the same error. No extrapolated
error bound, eye compliance, or comparison with a physical board is implied.

On the 100 Mbps switching TSX coupon in ngspice 42 the largest change over
all probes was 0.996 mV for time and 0.803 mV for space. Other geometries,
loads, edge rates and stimulus sequences need their own checks.

### IBIS corners

Choose one `ibisCorner` per board. The selected column drives vendor
conversion, reference checks, inferred supplies and waveform or ramp edge
planning, including aggressors. Check `compiled.evidence.ibis_corner` and the
resolved `stackup` before comparing runs. Explicit sources retain their own
values. Check the mismatch warning when both terminal references are known.
A retained source with a DC `voltage` to the channel ground sets the ideal
die bias of every IBIS reference on its net to that voltage. Only a supply
feed releases the biases. Missing vendor data can prevent a solve.
Models from different vendors often agree at `typ` but not at `min` or
`max`: a DDR3 DRAM model gives its supply 1.425 V at `min` while a controller
model rated for 10% gives the same net 1.35 V. A `<voltagesource>` with a DC
`voltage` from that net to the channel ground sets it, and the models' own
voltages for it are not used; the mismatch warning is skipped for that net.
Without one, planning fails with `supply_reference`:
`Net VCC: .TX needs 1.35 V and .RX needs 1.425 V at the minimum IBIS corner;
add a <voltagesource> to set it.` A rail with no named net is named by a port
on it, such as `.TX > .VCC`.
`RoutedPipelineSolver.sweepIbisCorners({ input, context })` overrides
`ibisCorner` and runs minimum, typical and maximum sequentially. It rejects
on any failed solve. All three runs save internal die and rail probes.
Single runs also save these probes.
A differential die trace subtracts the negative receiver die pad when
both legs are modeled. A missing opposite pad fails compilation with
`ibis_contract` to prevent a mislabeled single-ended comparison. Single-ended
traces reference local pulldown. The extra saved vectors change deck and
artifact hashes compared with an implicit typical run. Auxiliary leg
copies measured against global ground omit receiver guides and margins
when their reference differs from the declared pin reference.
Inspect warnings and resolution status in each
`runs[i].result` before using `extremes`. Only matching experiment IDs,
probe names and source ports present in every run are compared. Each
voltage extreme includes the corner where it occurred. Ties retain the
first column. A missing margin in any run omits that comparison. Different
edge timing can change capture windows when no duration is declared.
Set an explicit duration for comparisons. No mixed device corners,
temperature interpolation or statistical worst-case ordering is assumed. Visual threshold guides still use scalar model values.

With the locked SN74LVC1G04 model and the same 100 Mbps coupon on ngspice 42,
minimum, typical and maximum inferred 3.0, 3.3 and 3.6 V and selected edges
of 943, 583 and 244 ps respectively. The maximum case produced a 5.01 V
simulated peak. Investigate overshoot, clamp validity, terminations and
sensitivity before treating such a peak as a board prediction.

### Diagnosing the maximum-corner peak

The locked LVC1G04_IN_33 input has a ground clamp and no upper power
clamp. The generated upper clamp carries zero current. Its Vinl and Vinh
are scalar values. No explicit source was present, and the deck and die
biases both used 3.6 V. With checked resolution, ngspice 42 produced
5.014 V at the board pin and 5.199 V inside the receiver package. The
board peak occurred at 12.873 ns. Maximum board DATA differences were
6.22 mV under time refinement and 1.58 mV under spatial refinement.

A diagnostic deck with 22 Ω in series at the driver reduced the board
peak to 4.093 V. This is consistent with underdamped interconnect and
package dynamics. The added resistor is absent from normal runs. No
assumed clamp or voltage clipping was applied to the result.

The same maximum corner with the illustrative 0.1 Ω, 1 nH, 10 nF feed
caused the driver supply to reverse at about 11.86 ns. The pipeline now
rejects this combination with `supply_reference`. Fixed-bias IBIS currents
can become nonphysical as internal references move. Inspect `DIE_RAIL_`
and compare `_DIE` against board-pin waveforms even on accepted runs.
The guard catches polarity reversal only. It cannot certify valid bias,
predict damage, or establish compliance. These results are synthetic.

Via barrels and open stubs use the thickness-weighted permittivity of the
dielectrics they cross. The concentric opening estimate removes annular
pad area over a measured void. Eccentric openings, fringe fields and
nonfunctional pads remain approximate or omitted. Four pi sections per
open stub distribute its estimated L, C and plating DC resistance. The
stub uses the same concentric return radius for both fields and omits
skin loss. The ngspice AC test checks its first notch against
`c / (4 length sqrt(er))` within 1%. A 2 mm stub at er 4 gives 18.74 GHz
ideally. This isolated geometry test lies above the 5 GHz trace-loss band
and does not extend the qualified frequency range of the channel. Independent midpoint
integration checks unequal post inductance. Neither test establishes
the actual L or C of a fabricated via.

### Reading probe measurements

Each channel simulation includes `measurements` in capture order. The plan
manifest records the accuracy mode, corner, stackup materials and supply
feed. See the compiled evidence for the resolved materials.

- `minimumV`, `maximumV` and `swingV` cover the full capture including startup.
- When the receiver model provides scalar Vinl and Vinh, `guides` counts
  entries at or below Vinl and at or above Vinh. Times are interpolated
  seconds from simulation start. A trace starting high has no rising entry
  until it drops below Vinh and returns. Ringing counts again.
- Compare board pins and available `_DIE` probes separately. Guides do not
  follow rail droop or corner-specific model specs. They cannot establish
  timing or noise margin at a sampling instant. Missing vendor waveform
  columns are never filled from typical samples.

Three checked runs of the 18 ns, 100 Mbps two-trace example on ngspice 42
gave the following simulated board-pin values. Each passed the 10 mV screen.

| IBIS column | DATA peak | First DATA entry at 2 V | VICTIM_0 range |
| --- | ---: | ---: | ---: |
| minimum | 3.004 V | 14.625 ns | −0.024 to 0.088 V |
| typical | 3.589 V | 13.188 ns | −0.260 to 0.301 V |
| maximum | 5.012 V | 12.458 ns | −0.973 to 1.510 V |

At maximum, the quiet pin left the guaranteed low region (0.8 V) without
reaching the high guide (2 V). The logic state in between is uncertain.
Inspect the die waveform and compare termination or spacing changes before
drawing a conclusion. This short pattern cannot bound worst-case crosstalk.

### What receiver margins mean

Read `measurements.json` for the reported trial under each channel simulation.
For driven receivers with logic guides, `margin` uses the
transmitter bit centers, beginning half a bit after the declared offset.
The command pattern already represents output logic. Linear interpolation
gives a signed margin of Vinl minus voltage for a zero or voltage minus Vinh
for a one. Negative means outside the expected region. `missedCenters`
counts negative samples. `missedCenterBits` lists their zero-based indices
from the start of the stimulus, continuing across pattern repeats. Moving
a miss from one bit to another changes the checked decision even with
the same count and worst voltage. Check `sampledBits` before interpreting zero misses.
`worstCenterV` and `worstCenterSeconds` are absent if no center was captured.

For a constant generated pattern, `constantPatternMarginV` covers every
sample, including startup. `outsideBandSeconds` sums the portions of each
linear segment beyond the expected threshold. At maximum on the checked
coupon both quiet-line centers were low, yet the waveform exceeded Vinl
by 0.710 V and spent 406 ps outside the low band. This is a routing warning.
It cannot predict a latch event. There is no clock recovery, propagation
delay compensation, glitch filter or setup/hold specification. A pin
measurement and a die measurement have different references. Missing
guides, disabled drivers and gaps longer than a bit
omit the margin.

### Which sampling phases work?

For a receiver with guides, `margin.samplingWindow` reports the widest
continuous interval within one bit where **every complete captured bit**
meets its expected guide. The start and end are seconds from the start
of each transmitted bit. The calculation linearly interpolates crossings,
clips each violation to the bit, then excludes all violating phases.
Ringing can split the interval. Equal widths favor the earlier interval.
Zero width means no common opening. The field is omitted unless complete
bits include both levels. Center counts can include a partial final bit.

On ohmx-box with ngspice 42, the typical SN74LVC1G04 two-trace fixture at
100 Mbps with pattern `0111` and 39 ns duration captured four centers and
three complete bits. For DATA the window ran from 3.188 to 10.000 ns.
Standard, refined and checked gave 6.812 ns width to three decimals.
One sequential run took 0.40, 0.58 and 1.20 seconds respectively after
rendering. Timings depend on the board, cache and machine.

Only a rising transition was exercised. The converter rejected 60 ns
runs of `01` and `0011` because switching had not settled before the next
edge. No samples were synthesized for those runs. This finite-pattern
window excludes whole-bit latency shifts and clock recovery. It cannot
establish setup, hold, statistical jitter or a bit error rate. A common
sampling phase across corners must meet each run's constraints.

Unshifted `samplingWindow` results are clipped at the transmitted bit boundary. Even a delay
shorter than one bit reduces the reported width. A delayed but open eye
can have a zero reported window. There is no wrap or latency search.
The widest intervals alone cannot rule out a smaller shared opening.

A second ohmx-box experiment used 10 Mbps repeating `01` for 320 ns with
checked mode and all three corners. Both rising and falling edges
were present. Three complete DATA bits shared a window ending at 100 ns.
The board-pin opening began at 4.625, 3.261 and 2.458 ns for minimum,
typical and maximum. At the die the starts were 4.624, 3.256 and 2.463 ns.
All runs passed the 10 mV sensitivity screen. At maximum, VICTIM passed
all three center samples but spent 840 ps total above Vinl. This checks
reference handling and shows a risk of sampling only at centers. The
5 MHz repetition rate is below the nine-pole fit band. No measured board
or independent full-wave result was used.

### Arrival timing and shared corner windows

For data with guides, `margin.arrivalWindow` aligns once to the first
commanded change. The receiver must still be in its initial logic band
at launch. The first crossing of the midpoint between Vinl and Vinh in
the commanded direction sets `delaySeconds`. The calculation shifts all
bit boundaries by this same delay, including whole bits. It keeps every
valid interval across complete shifted bits. Start and end are delays
**from the original transmit boundary** and can exceed one bit period.
Unshifted centers and `samplingWindow` are preserved.

The sweep intersects all `intervals` before selecting the widest
`commonWindow`. A zero width indicates disjoint openings. No field means
at least one arrival window was unavailable, capture durations differed,
or a checked trial was sensitive or undersampled. When delays leave unequal
numbers of complete bits, `completeBits` reports the smallest count.
The intersection retains constraints from all additional complete tail
bits in longer observations. This can narrow or close the window compared
with truncating all runs at the common prefix.
Standard and refined sweeps have no resolution screen. Verify that the
declared pattern, capture length and clock are appropriate before relying
on the result. Neither check models setup, hold, jitter or clock recovery.
If another transition in the same direction has already launched by
the first crossing, a dropped pulse and long propagation delay can look
identical. The result sets `margin.ambiguousArrival` and withholds the
aligned and common windows. The same applies when the first crossing
dwells at the midpoint, returns to it before reaching the target logic
band, or never reaches that band within the capture. The algorithm does
not skip a bad first edge to find a better fit later. Raw bit centers
and the unshifted window remain available. A full-swing spurious pulse
can still misalign the pattern.
Do not infer channel flight time alone from a delay that includes the driver.

On ohmx-box the checked SN74LVC1G04 two-trace sweep at 25 Mbps used
170 ns of repeating `01`, with four complete bits and both edge directions.
The DATA midpoint delays were 4.426, 3.068 and 2.398 ns. All three runs
passed the voltage sensitivity screen. The board-pin common interval ran
from 4.625 to 42.223 ns (37.597 ns wide), versus 37.614 ns width at the die.
At maximum corner the quiet board pin exceeded Vinl for 867 ps total
despite four valid centers. These numbers concern one synthetic pattern.

### Independent checks and finite return foil

With `SI_NATIVE_TESTS=1` and the locked models on ngspice 42, the
matched-line delay, open-end reflections, symmetric pair propagation and
vendor DDR3 fixture replay checks passed. Replay exercises the converter
against its input data. It cannot validate a fabricated channel.

For the mixed-thickness pair in `tests/simulation/route-ladder.test.tsx`,
mode 0 at 10 MHz originally gave 0.5830 dB/m against a 15.2 µm plane
filament reference of 0.6525 dB/m (−10.66%). Changing only the reference to
infinite thickness gave 0.5822 dB/m. With finite foil the ladder gave
0.6468 dB/m (−0.87%) against the original reference. All three native
attenuation tests passed the existing limits from 10 MHz to 5 GHz.
The filament comparison shares the electrostatic capacitance matrix.

In refined and checked modes, inspect `compiled.evidence.plane_diffusion_seconds`.
For common diffusion time τ = μ₀ σ thickness², a passive resistor and
inductor ladder approximates x coth(x), with x² = sτ. This retains the
sheet resistance at DC. The current footprint still comes from the
high-frequency field solution. The shared remainder includes mutual and
capped conductor terms as well as plane loss. Its DC resistance is an
estimate. No spatial plane or return-current spreading solve is performed.
Standard retains the infinite thickness model. In refined and checked runs
with unequal diffusion times, inspect `cell_plane_diffusion_seconds` in
ladder cell order. Independent groups use their own sheets. Cells connected
by a nonzero mutual skin term, even indirectly, must share a response to
keep the loss matrix reciprocal. In refined or checked mode, an unknown or conflicting
response raises `simulation_capability`, including a stripline between
dissimilar foils. Thickness uses the same coordinate precision as the
stackup. Compare the diffusion times directly after this conversion.
A cell can span multiple reference surfaces, so even one trial can
expose an unsupported group. Standard accuracy uses infinite thickness
throughout and cannot establish finite sheet resistance.

### Independent full-wave pair reference

The optional [Maxwell calculation](../tools/reference/microstrip.py) solves
the vector curl-curl eigenproblem at fixed longitudinal propagation constant
using transverse Nédélec edges and a longitudinal nodal field. It does not
read the pipeline's capacitance, inductance, material fits or waveforms.
The pair has 1 mm wide, 35 µm thick perfect conductors, 0.5 mm edge gap,
a 1 mm substrate with relative permittivity 4, air above and ground below.
A magnetic or electric symmetry wall selects even or odd excitation.
The homogeneous control recovered 6.671282 ps/mm at both propagation constants.

On ohmx-box, use a separate Python environment with numpy 2.5.5, scipy 1.18.1
and scikit-fem 12.0.2. Run
`OPENBLAS_NUM_THREADS=1 python tools/reference/microstrip.py`. Normal tests
use recorded values and require no Python. Phase delays are in ps/mm.

| Mode | Propagation constant (rad/mm) | GHz | Maxwell | Pipeline 12 panels | Pipeline 24 panels |
| --- | ---: | ---: | ---: | ---: | ---: |
| Even | 0.035 | 0.9504 | 5.86134 | 5.85057 | 5.85407 |
| Odd | 0.035 | 1.0499 | 5.30559 | 5.30354 | 5.30370 |
| Even | 0.175 | 4.7091 | 5.91454 | 5.85057 | 5.85407 |
| Odd | 0.175 | 5.2391 | 5.31622 | 5.30354 | 5.30370 |

At 16 subdivisions moving the outer electric walls from 20 to 40 mm
changed delay by up to 0.10%. Increasing subdivisions from 16 to 24
at 40 mm changed it by under 0.04%. The regression budgets of 0.3% and
1.2% cover this fixture only. The even mode near 4.71 GHz is about 1%
slower than the 24-panel quasi-TEM prediction. A finer static mesh cannot
recover this dispersion. The odd high point lies above the loss fit band.
These checks cover lossless uniform propagation only. They do not validate
via scattering, conductor loss, package models or receiver voltage.

### High-rate two-trace DDR3 experiment

Run `SI_NATIVE_TESTS=1 bun test tests/pipeline/routed-pipeline/ddr-coupon.test.tsx`
with ngspice and the locked models in `IBIS_MODEL_DIR`. This synthetic
TSX board has two straight 8 mm paths at 0.35 mm pitch. Each lane uses
a separate AM335x M3 Model_336 driving a W631GG6MB-12 E3 ODT_60 input.
The two components have separate ideal supplies because their minimum
and maximum model voltages differ. Ground is shared. The quiet path
stays low. DATA uses the first 16 bits of a pseudo-random binary sequence
(PRBS7) with seed 37. No shared-package switching, strobe or controller
timing is represented. The 40 ns duration is shorter than a full sequence.

At 400 Mbps on ohmx-box, all nine simulations passed the sensitivity
screen in a single checked sweep taking about 86 seconds. Each die capture
had 16 valid unshifted centers and 15 complete aligned bits. The minimum,
typical and maximum die openings on their primary grids were 2.279, 2.382
and 2.354 ns. Intersecting all nine yielded **1.913 ns** at the die
(0.976 to 2.889 ns after launch) and **1.895 ns** at the board pin.
A receiver using one clock cannot assume the best corner's opening.

At 800 Mbps for 20 ns on the same fixture, typical and maximum completed
but minimum failed the converter's overlapping-edge guard. Typical missed
nine unshifted centers at the die while retaining a 1.131 ns aligned
opening. This is a partial result, with no three-corner conclusion.
The converter guard stays in place. Neither run qualifies DDR3 compliance.

### Via aperture reference

The coax approximation extends a shield along the entire barrel even
when only two thin return planes exist. To quantify this, run
`OPENBLAS_NUM_THREADS=1 python tools/reference/via.py` in the optional
Maxwell reference environment. This separate quadratic finite-element
solve integrates electrostatic energy over a volume of revolution.
The axis and outer walls have zero normal flux. Copper is held at 1 V
for the signal and 0 V for both return planes.

The six-layer TSX coupon has 0.136 mm plated barrel diameter, 0.2 mm
end pads, 15.2 µm return foils and 0.9624 mm between outer copper inner
faces. The field and reference resolve the five laminate slices with
relative permittivities 4.1, 4.23, 4.4, 4.23 and 4.1. Both assume the
span-average 4.23957 inside etched foil clearances and air outside.
The earlier uniform laminate reference gave 187.42 fF for 0.3 mm openings.
Optional mesh guides within 1 nm of a physical edge are omitted. Outer copper is modeled as solid end disks.
At 10 subdivisions per interval and 6 mm outer extent the results were:

| Bottom / top hole diameter | Reference capacitance | Previous coax estimate |
| --- | ---: | ---: |
| 0.3 / 0.3 mm | 186.36 fF | 299.2 fF |
| 0.6 / 0.6 mm | 137.97 fF | 159.0 fF |
| 0.3 / 0.6 mm | 162.19 fF | 229.1 fF |

Eight subdivisions with 3 mm extent differed by under 0.1%. This is a
static comparison for isolated circular holes. No connected traces,
stitches, solder mask, loss or resonances enter the reference. It cannot
verify via inductance or scattering parameters.

Each mode uses a separate finite-volume calculation on a graded
radial and vertical grid. It integrates flux over annular faces, eliminates
free potentials and splits the resulting total capacitance equally between
the two terminals. The two end pads are included once. This equal split
does not resolve asymmetric longitudinal loading. Exact repeated geometry
is reused within one deck. Before resolving individual laminate slices, a nominal 0.3 mm pair took about
18 ms at 12 subdivisions and 49 ms at 16 subdivisions in isolation on ohmx-box.

| Rendered aperture diameters | Standard, 8 | Refined, 12 | Checked spatial trial, 16 |
| --- | ---: | ---: | ---: |
| 0.3 / 0.3 mm | 190.14 fF | 188.31 fF | 187.62 fF |
| 0.6 / 0.6 mm | 139.79 fF | 138.93 fF | 138.60 fF |
| 0.3 / 0.6 mm | 164.36 fF | 163.36 fF | 162.98 fF |
| Four 0.3 mm openings | 241.32 fF | 238.68 fF | 237.68 fF |

Adding the two middle planes gives 235.66 fF in the independent reference.
The regression allows 3% in standard, 2% in refined and 0.9% in the spatial trial including polygonal
aperture error. Inspect `viaFieldSubdivisions` in the transition. Only
outer-to-outer vias with at least one measured opening clear of the
barrel qualify. Every measured ring must stay within 2 µm of its
inscribed radius. The field solve includes only identified openings.
Incomplete plane geometry can bias the result.

### Required via geometry

The pipeline evaluates the connected `barrel`, then any `bottomStub` and
`topStub` separately. Bottom and top refer to physical stackup position,
independent of trace direction. An enclosed round opening supplies its
diameter from the copper. A span with multiple round openings uses the
nearest plane along each slice in the coax model. Through vias that meet
the field criteria above use the individual openings in the field solve.

If a span crosses no measurable opening, or one of its openings is
irregular, assembly stops before ngspice. The error names the PCB via
and the span. Supply that span's equivalent coax outer diameter in
`input.viaCoaxDiameterMm`, keyed by `pcb_via_id`. It must be finite and
larger than the plated barrel diameter. Do not specify a diameter for a
measured round span or an absent stub. The plan records the declarations.
Each affected transition records the supplied values and emits a warning.

An equivalent diameter describes a model. For a span of length ℓ and
plated diameter d, the coax equation is C = 2πεℓ / ln(D/d). If an
independent extraction supplies **barrel-only** C, solve for
D = d exp(2πεℓ/C) with consistent SI units. Use the same dielectric as
the span. Do not include pad capacitance twice. For a stub the same D
sets both inductance and capacitance. This cannot reproduce arbitrary
3D fields. Irregular end-pad area still uses nearest copper. If there
is no credible equivalent, correct the board geometry or leave the
simulation blocked. The former pad diameter plus 0.20 mm rule is removed.

### Forwarded clock

The optional `strobe` on a data measurement tests a different question from
`commonWindow`. How much time does the data stay valid around the clock
that actually arrived in this run? Declare exactly one clock with one
receiver and the same rate as the data, delayed by half a bit. Every matching
lane with input guides in the simulation is assumed to use it. Separate unrelated
clock domains. A literal `"01"` does not declare a clock.

The first clock edge launches at data bit 1's center (zero-based).
With receiver guides, require its rising crossing before the next rising
command (two bits later). Center each subsequent search on that observed
crossing plus an integer number of bit periods. Each window extends half
a bit on either side, excluding its right endpoint. Keep bit labels fixed.
This tolerates variations across a transmit boundary. A shift of half a
bit from the initial delay may still lose alignment. A missing full clock
cycle cannot be distinguished from a longer delay. Never realign later edges.

Exclude bit 0 and incomplete launch intervals. For subsequent bits also
require the full centered window to fit in the recording. A short first
record can still report a crossing with truncated hold coverage.
Within each complete interval require one crossing with
the commanded polarity, at the midpoint of the single-ended input guides
or zero volts on a differential clock. Pair pin with pin and die with die.
Linear interpolation finds the data voltage there and the nearest exits
from the expected logic band on both sides, capped at one bit and the
capture bounds. Each minimum may come from a different edge.
Missing, extra or reversed crossings increment `ambiguousEdges`. Wrong or
indeterminate data increments `missedEdges`. Either withholds both minima.
A noise crossing can still impersonate a missing clock edge.

On ohmx-box the same 400 Mbps, 40 ns two-trace coupon with the quiet
line changed to a single-ended forwarded clock gave 14 complete edges
and no missed or ambiguous edges per standard run. Die minima in ns were

| Vendor column | Before | After |
| --- | ---: | ---: |
| Minimum | 1.109 | 1.114 |
| Typical | 1.186 | 1.193 |
| Maximum | 1.150 | 1.156 |

This synthetic clock uses a second data buffer. It does not validate a
differential DDR3 strobe. These are available intervals before subtracting
receiver setup, hold, jitter or slew penalties. Scalar guides, a short
pattern, and a matched pair of short traces limit the inference. No new
solver run is required to calculate these measurements.

A single-ended clock must reach both logic bands around its received crossing.
The swing may finish after the next launch but must reach the band before
the clock crosses the midpoint again.
A 2 mV ripple around the midpoint otherwise appears to be a valid edge.

Two consecutive samples exactly at the clock midpoint leave the crossing
time undefined under linear interpolation. An interval overlapping that
plateau is ambiguous. For example, a differential clock at zero from 1.60
to 1.95 ns with data leaving its band at 1.85 ns previously reported
250 ps of hold. The same samples also permit a crossing after the data
became invalid. Withhold timing and sampled voltage margin in this case.
A single sample on a monotone crossing still identifies one instant.
This checks only an exact plateau in the recorded samples. It imposes
no minimum slew rate or additional voltage tolerance.
`clockCheck` distinguishes this test from a differential swing check and from `zero-crossing-only`,
which cannot reject small swings without a differential input specification.
`ambiguousBits` and `missedBits` list the affected zero-based bit indices.

Checked mode flags changes in failed bit identity or coverage and changes
over `timeSeconds` in either minimum. A stable failure is still a failure.
`commonStrobe` takes the smallest interval on each side separately across
the numerical trials and then the vendor columns. The sweep omits it on
any failed edge, unequal coverage, or a sensitive or undersampled checked
run. Standard and refined sweeps omit the numerical screen.

If data stays valid to the end of the capture, that last observation only
bounds the time after the clock edge from below. When this bound is shorter
than all measured intervals, `truncatedAfter` is true and the after minimum
and combined result are withheld. Extend the capture to resolve it.

### Strobe budget

An evaluated budget reports `resolution: "unchecked"` for single-resolution
runs and `"stable"` only when every supplied capture passed its numerical
check. Both describe simulated intervals. Neither qualifies the hardware.

`strobeBudget` accepts one probe or a list on corresponding channels from one
or more inspections. Use the same board, receiver, pattern and reference
levels throughout. The channel view records `timingInputsSha256` over
the ordered JSON encoding of the accuracy setting, driver states and
stimuli (including aggressors, inversion, offsets and expanded bits),
and every probe name, signal and reference identifier and voltage guide.
Different hashes return `coverage`. This deliberately rejects reordered
inputs and extra probes too. The hash excludes measured waveforms and
the selected vendor column so corresponding corner results can differ.
It cannot verify identical layout, device models or physical supplies.
Keep those fixed when comparing corners.

On ohmx-box the 20 ns, 800 Mbps synthetic fixture with seeds 37 and 38
previously gave 574 ps before and 624 ps after the clock across the two
different sequences with zero deductions. Each run is useful separately.
Their combination does not test the same traffic at different corners.

Apply device slew and voltage derating before supplying setup
and hold times. This calculation supports finite nonnegative requirements
only. Use the reference point where the requirements were specified.

For a shared clock, list all required data probes from one simultaneous
channel simulation per corner. Each lane must use the same clock probe,
period, edge coverage and clock qualification. Empty, repeated or missing
names return `coverage`. Use the same setup, hold and uncertainty for every
lane. Each side takes its own minimum over lanes, runs and checked trials.
For different per-lane requirements, intersect the individual shift
intervals after applying each lane's requirements.

On ohmx-box, switching two lanes together on the synthetic 8 mm fixture
at 800 Mbps gave 553/610 ps before/after on DQ0 and 550/613 ps on DQ1.
A clock shared by both had 550 ps before and 610 ps after, rounded to
whole picoseconds. The run used 20 ns, seeds 37 and 38, typical buffers,
ideal die rails and standard resolution, with zero deductions. These
times exclude device requirements and uncertainty.

Repeat with `SI_NATIVE_TESTS=1 bun test tests/pipeline/strobe-budget/byte.test.tsx`
and the local vendor files. Eight data lanes (seeds 37 through 44) shared
one differential strobe. The TX data balls M3, M4, N1, N2, N3, N4, P3, P4
map to RX E3, F7, F2, F8, H3, H8, G2, H7 in the vendor pin tables.
Pad positions are synthetic. The extra data traces are spaced 0.45 mm
centre to centre and the ground via moves to clear the new pads.

On the #349 extraction baseline the byte took 64 seconds on ohmx-box.
DQ3 limited both sides at 430/602 ps. Reading DQ0 alone in that same run
gave 510/612 ps. This difference measures the consequence of selecting
one lane. It cannot isolate crosstalk from pin parasitics or bit history.
The fixture has no data vias, package supply bounce, training or random
jitter. This short typical run gives no bound on untested sequences.

The three entries of `limiting` point to the input `channelIndex` (from
zero) and `probe` that attained each minimum. Ties select the first run
then the first requested probe. In checked mode this identifies the run
containing the limiting numerical trial. `minimumDataMarginV` is the
smallest signed distance to the relevant logic guide at the measured
clock crossings, before any phase adjustment. It gives no guarantee
about voltage at a shifted sampling instant. A missing or nonfinite
minimum withholds the budget.

The same synthetic byte on ohmx-box produced 14 qualified strobe
crossings per lane per run. DQ3 limited all three quantities here.
That agreement is specific to this short pattern.

| IBIS column | Before (ps) | After (ps) | Data margin at clock (mV) |
| --- | ---: | ---: | ---: |
| Minimum | 408 | 595 | 241 |
| Typical | 430 | 602 | 304 |
| Maximum | 418 | 600 | 288 |

To reproduce, run the following from the project root with Bun, ngspice
and local vendor files. All three runs use standard resolution, so the
combined result is unchecked. Zero deductions expose available time.

```ts
import { solveDdrStrobe } from "./tests/fixtures/solve-ddr-strobe"
import { strobeBudget } from "./src"

const channels = []
for (const corner of ["minimum", "typical", "maximum"] as const) {
  channels.push(await solveDdrStrobe({ lanes: 8, slowStrobe: false, corner }))
}
const probe = ["DATA_0_DIE", ...Array.from({length: 7}, (_, i) => `DATA${i + 1}_0_DIE`)]
console.log(strobeBudget({
  channels, probe, setupSeconds: 0, holdSeconds: 0, uncertaintySeconds: 0,
}))
```

Let B and A be the minimum observed time before and after a qualified
clock crossing across all included edges and runs. For checked captures
the calculation takes the common strobe across all numerical trials.
Let U bound additional relative displacement of data and clock in either
direction. Include unmodeled skew or bounded jitter once. Observed clock
variation is already present. A standard deviation is not a bound.

- Setup slack = B − setup − U.
- Hold slack = A − hold − U.
- A clock shift d adds d to setup slack and subtracts d from hold slack.
  Both are nonnegative for −setup slack ≤ d ≤ hold slack. Positive d
  delays sampling. If the interval is empty, `shiftSeconds` is absent.

For example, with 500 ps before, 300 ps after, 500 ps setup, 200 ps
hold and ±25 ps uncertainty, the present sampling point misses setup by
25 ps. A shift of +25 to +75 ps fits the observed valid intervals.
These numbers are an arithmetic example. Moving a physical clock trace
can also change crosstalk, so simulate the edited layout again.

An out-of-range rail, sensitive or undersampled check, mismatched coverage
or unavailable common strobe yields `status: "unavailable"` and a reason.
Unchecked captures remain unchecked. Missing rail ranges are unverified.
The interval assumes rigid displacement within the observed valid region.
It excludes other sampling windows and does not predict jitter statistics,
bit error rate, training success or protocol compliance.

### Differential strobe

The receiver's ordered physical pin pair must match a positive `vdiff`
in IBIS `[Diff Pin]`. The P minus N waveform uses −vdiff for low and
+vdiff for high, following the
[IBIS Modeling Cookbook, section 5.5.4](https://www.ibis.org/cookbook/cookbook-v4.pdf#page=73).
This applies to pin and die measurements. Individual legs have no such
guides. A differential strobe must reach both levels around the zero
crossing. The crossing must occur in the launch interval, but the swing
can finish later, before recrossing. Without a usable threshold, the result
says `zero-crossing-only`. Crossing and miss counts remain diagnostic.
There is no timing, sampled voltage margin or combined strobe result in that case.

`minimumDataMarginV` samples the interpolated data voltage at each qualified
clock crossing. A one uses voltage minus the high guide and a zero uses
the low guide minus voltage. A negative minimum quantifies a missed bit.
Ambiguous clock edges suppress the minimum. With complete, valid timing,
`commonStrobe` takes the smallest voltage margin across runs independently
of the two time minima. They may come from different bits or corners.
A change over `voltageV` across numerical trials flags sensitivity even if the
individual waveforms move less at fixed times.
These guides do not check common-mode voltage or slew.

The synthetic `tests/fixtures/ddr-strobe.tsx` has one AM335x package
driving one W631GG6MB-12 package over three straight 8 mm top-layer
traces, each 0.24 mm wide over inner1 ground. The data lane uses M3 to E3.
The strobe uses P1/P2 to F3/G3 with a 0.350 V differential guide.
It covers 20 ns at 800 Mbps, 16 commanded data bits of a pseudo-random
binary sequence (PRBS7, seed 37), and a half-bit strobe offset. The
separate ideal package supplies follow their own vendor columns.

The transmitter uses the vendor's fastest 12 mA, 5% supply settings
(`Model_351`, `Model_663`, `Model_855`) with `ODT_60` receivers.
These were selected for compatible supply ranges and settling within
one bit at every corner. The earlier converter rejected the slower 9 mA strobe
`Model_599` at minimum. See [the rerun](#slower-strobe-at-800-mbps).
`Model_658` still fails typical because the required settling evidence is missing.
Do not substitute these settings for a
board's actual programmed drive strength. This small coupon omits a full
switching byte, signal vias, training, jitter and protocol timing limits.

#### 800 Mbps numerical check

On ohmx-box the 20 ns coupon took 232 s for all nine transients. Each
corner had 14 complete clock edges with no ambiguous or missed samples at
either location. The table takes the smallest time on each side across
the base, finer time and finer spatial runs. The last column includes all
probes. These results describe the swing and timing screens in #281,
before the additional sampled voltage screen.

| IBIS column | Pin before / after (ps) | Die before / after (ps) | Largest waveform change (mV) |
| --- | ---: | ---: | ---: |
| Minimum | 546.8 / 618.7 | 570.4 / 618.9 | 1.18 |
| Typical | 544.9 / 628.5 | 573.9 / 624.5 | 1.90 |
| Maximum | 532.3 / 619.6 | 569.0 / 616.2 | 2.77 |

The receiver uses scalar 0.6 V and 0.9 V data guides. Neither the short
pattern nor the convergence screen establishes a DDR3 timing budget.

#### Full pattern at the received clock

With the same fixture, change only the recording duration to 161.25 ns
and use standard accuracy for a three-column sweep. This covers 129 bit
periods, allowing for the initial clock level and the incomplete final
interval. The 127 observed crossings span one full PRBS7 cycle. On
ohmx-box all three runs completed in 239 s total, with no misses or
ambiguous clock edges. Values are rounded to the nearest mV and ps.

| IBIS column | Pin margin (mV) | Die margin (mV) | Die before / after (ps) |
| --- | ---: | ---: | ---: |
| Minimum | 274 | 281 | 571 / 619 |
| Typical | 340 | 358 | 574 / 624 |
| Maximum | 320 | 342 | 569 / 616 |

The minimum column limits voltage while the maximum column limits the
available time. A single “worst” corner would hide this distinction.
This longer run has no numerical sensitivity check. One deterministic
cycle does not cover random jitter or establish a bit error rate.

#### Package supply sensitivity

On ohmx-box, the 20 ns typical DDR3 coupon in standard mode gave the
following results. The board source stays at 1.5 V in both cases.

| Supply boundary | Transmitter die rail (V) | Receiver die rail (V) | Worst data margin at die (mV) | Die before / after (ps) |
| --- | ---: | ---: | ---: | ---: |
| Inferred ideal die biases | 1.500 | 1.500 | 359 | 574 / 624 |
| Explicit zero R and L, package retained | 0.972–2.177 | 1.227–1.758 | 311 | 517 / 610 |

A separate 1 µΩ feed reproduced the package-only margin within 1 µV.
This checks the zero-impedance boundary. The very large excursions make
the fixed-bias switching weights suspect even though no data bit missed.
The synthetic package uses only one supply ball and one return ball per
end. Real packages can have many parallel supply connections. Do not use
these rail excursions as predictions for an actual DDR3 board.

The package-only run triggered `railRange.outside` on the transmitter
(1.425–1.575 V vendor columns). This screen uses the full capture, including
startup, and allows 10 nV roundoff. It compares pullup minus pulldown to
the ordered endpoint differences only when distinct, complete and enclosing
the typical difference. Explicit pullup and pulldown references override
the voltage and zero defaults independently for each table. A missing range means untested.
The columns describe characterization points, not absolute maximum ratings.

One excursion anywhere in a channel suppresses its common timing windows
and strobes across checked trials and its combined margins across corners.
Raw measurements, per-run timing, numerical status and voltage extrema
remain available for diagnosis. A false `outsideRailRange` means no detected
excursion. It cannot certify every rail or validate switching under droop.

#### Sensitivity to the number of package connections

The single-ball result above depends strongly on the assumed current paths.
On ohmx-box we repeated the 20 ns typical case with synthetic parallel
connections. Neither package configuration kept both rails inside the
1.425–1.575 V characterization range.

| Nominally parallel connections | Transmitter rail (V) | Receiver rail (V) | Die data margin (mV) | Die before / after (ps) |
| --- | ---: | ---: | ---: | ---: |
| One power and return per end | 0.972–2.177 | 1.227–1.758 | 311 | 517 / 610 |
| All same-name power and return balls | 1.303–1.602 | 1.409–1.587 | 325 | 560 / 624 |

To repeat this diagnostic, use temporary local copies of the two IBIS
inputs for the DDR strobe fixture. Count the matching power or ground rows
in each component's pin table. For each representative pin below, set its
individual resistance and inductance to the typical package values divided
by the count, and its capacitance to the typical package value multiplied
by that count. Include the three optional per-pin columns in the table
header. Leave all signal values unchanged. Run standard accuracy with the
typical corner and explicit zero board resistance and inductance.

| Component | Power ball and count | Return ball and count |
| --- | --- | --- |
| AM335x | E5, 7 VDDS_DDR | A1, 38 VSS |
| W631GG6MB | A1, 9 VDDQ | B1, 9 VSSQ |

The vendor pin tables supply the counts but omit individual parasitics on
these supply pins. The calculation assumes identical uncoupled branches
with equipotential endpoints. It gives the DDR driver access to every
shared VSS ball, ignores current crowding and mutual inductance, and has
no on-die decoupling model. The pipeline does **not** automatically make
this substitution. Neither row bounds the real hardware response. Use the
comparison to identify where package data could change a decision.

#### Native package rail conversion

The preceding package comparisons used the former deck rewrite. With the
native package option in ibis-to-spice 373c4207, the same one-ball 20 ns
typical case on ohmx-box gave 0.923–2.133 V at the transmitter and
1.225–1.778 V at the receiver. Die data margin was 313 mV with 515 / 609 ps
before / after. Both rails still triggered the screen. The converter now
owns the package nodes and ground shunts. Treat this as a model change
when comparing old and new deck hashes or waveforms.

#### Mapped package connections

With a physical supply or an explicit feed, the planner retains additional
mapped power and ground balls sharing the selected reference's component,
IBIS signal name, role and electrical net. It requires one unique matching
reference. The converter joins their board terminals and die terminals
and records the branches under `compiled.evidence.assembly` in each
model's `metadata.packageRails.railPins[].physicalBranches`. No ball count
is inferred from an unmapped vendor pin. The ideal die path requires an explicit selection.

The 20 ns typical 800 Mbps TSX test with `<DdrStrobe parallel />` on
ohmx-box mapped 7 DDR power and 38 ground balls on the transmitter,
9 power and 9 return balls on the receiver. All extra pads use net
connectivity only. They have no routed supply copper and the fixture allows
the corresponding unconnected PCB port diagnostics. This gives every
ground ball an ideal board connection. For a merged matrix bus, the
converter retains the mutual terms once and uses uncoupled self terms for
the other branches. A vendor bus may already represent several pins.
Verify its interpretation before relying on the parallel result.

The transmitter rail reached 1.218–1.645 V and the receiver 1.431–1.572 V.
The measured die margin was 339 mV with 561 / 626 ps before / after.
The transmitter still exceeded the voltage range, so these measurements
remain diagnostic. This explicit pin mapping and native ground shunt
model supersede the temporary scalar substitution above for this test.

When data and clock select separate power references such as E5 and F5
on the same net, the plan identifies each additional ball it cannot assign
and lists both candidates. Those branches stay out of the physical model.
A shared board net alone cannot prove a common die connection. Resolve
the package mapping before relying on the reported rail excursions.

#### Slower strobe at 800 Mbps

To isolate the effect of clock drive strength on ohmx-box, we left
the data driver at `Model_351` and selected `Model_599` and `Model_791`
for the two 9 mA clock legs (`<DdrStrobe slowStrobe />`). The 20 ns
standard runs used inferred ideal die rails. Each had 14 complete die
clock edges, zero misses and zero ambiguous crossings.

| Vendor column | Worst die margin (mV) | Die before / after (ps) |
| --- | ---: | ---: |
| Minimum | 299 | 701 / 489 |
| Typical | 342 | 662 / 536 |
| Maximum | 328 | 642 / 544 |

At minimum, the 1.25 ns command spacing is shorter than the measured
settling intervals of 1.3841 ns and 1.5159 ns. The converter now checks
that the incoming fixtures stay within 1% of their initial levels relative
to each fixture swing, and that both switching coefficients stay within
0.01 of both their initial state and the outgoing cutoff. It checks through
the first knot at or after the join. The earlier edge finishes while the
next is still idle. The two clock legs report 134.1 ps and 265.9 ps in
`metadata.switchingTails[].maxLeadingOverlapSeconds`. Typical and maximum
needed no such overlap. The switching schedule preserves the absolute
times of the subsequent knots before the usual coefficient thinning.

This permits a measured initial delay. It cannot simulate active edge
interruption, pulse history, jitter or receiver training.

At minimum, a separate checked run passed the numerical screen.
Data die changes peaked at 0.146 mV with a finer time step and 0.127 mV
with a finer spatial mesh. Across all three trials the die retained
701.5 / 489.2 ps and 299.3 mV. Relative to the 12 mA checked result
the clock moves about 130 ps later within the data opening. The sums
of the two minima differ by less than 2 ps. These minima may come from
different bits, so their sum alone cannot establish an eye width.

Repeating both typical runs with the same 63 package branches and
ideal board sources gives the following **diagnostics only**.

| Strobe | Transmitter die (V) | Receiver die (V) | Die margin (mV) | Before / after (ps) |
| --- | ---: | ---: | ---: | ---: |
| 12 mA | 1.218–1.645 | 1.431–1.572 | 339 | 561 / 626 |
| 9 mA | 1.258–1.608 | 1.438–1.561 | 280 | 648 / 540 |

Both transmitter rails exceed the vendor envelope. Neither comparison
establishes a preferred drive strength. On-die supply decoupling and
power-aware switching currents are missing. Adding an arbitrary capacitor
to make the screen pass would not validate either model.

#### Longer forwarded clock routes

On ohmx-box, the 800 Mbps minimum-column 9 mA strobe fixture above
ran for 20 ns at standard accuracy with ideal die rails. Only the trace
length, board width and return plane extent changed. Use
`<DdrStrobe slowStrobe lengthMm={90} />` to reproduce the longer path.

| Length | First die clock delay | Complete intervals | Die before / after | Minimum sampled margin |
| --- | ---: | ---: | ---: | ---: |
| 60 mm | 1167 ps | 14 | 685 / 491 ps | 283 mV |
| 75 mm | 1259 ps | 13 | 667 / 482 ps | 283 mV |
| 90 mm | 1351 ps | 13 | 652 / 484 ps | 277 mV |

At 75 mm observed clock delays ranged from 1229 to 1259 ps, straddling
the 1250 ps bit period. Shifting by a whole bit marked all 13 intervals
ambiguous on replay. Centering on the observed first crossing recovered
all 13 with no missed data samples.

At 90 mm the old rule marked all 14 launch intervals ambiguous.
On the same ngspice samples the shifted intervals gave zero ambiguous
or missed edges. A fourteenth crossing was visible but its interval
ended after the capture. These are delays from commanded transitions,
including buffer and package response. The traces are straight, have
no signal vias and use one data lane. This checks event association,
not physical delay accuracy or DDR3 compliance.

#### Observed clock delay variation

Subtract each original clock command time from its interpolated receiver
crossing. Alignment changes the search interval only.
For a swing-qualified sequence with no ambiguous edges, read
`minimumClockDelaySeconds` and `maximumClockDelaySeconds` on the strobe.
At least two complete edges are needed for `peakToPeakClockDelaySeconds`.
A missed data sample does not erase valid clock observations.

On the same 60 mm capture the delays ranged from 1153.4 to 1166.9 ps
(13.5 ps peak to peak). At 90 mm they ranged from 1309.5 to 1351.4 ps
(41.9 ps peak to peak). Both extremes occurred on the first two edges
in each run. This includes startup, polarity effects and pattern history.
It cannot estimate random jitter or a bit error rate.

A combined strobe reports the earliest and latest delays across its
runs and the **largest within-run** peak-to-peak value. Subtracting the
combined endpoints would also include corner drift. In checked mode,
a change greater than `timeSeconds` in any of the three delay statistics
flags numerical sensitivity. These summaries do not compare individual
edge times when the extrema stay fixed.

### Rotation check for multiple return vias

On ohmx-box, three circular barrels spaced 0.6 mm apart in a row with
0.3 mm drills, 18 µm plating and a 0.2 mm plane gap passed core clearance
checks. The first barrel carries the signal. Rotating this geometry cannot
change an infinite-plane solution. The original eight-point wall sampler
gave 88.44102 pH at 0° and 88.45627 pH at 22.5°.

Run `python3 tools/reference/posts.py` with NumPy. The reference places
logarithmic line sources at half radius inside each conductor, enforces
constant potential at wall points and requires zero total current. Source
radius is a numerical choice. It does not change the physical barrel.
With 36, 48 and 60 sources per wall the result stayed at 88.395614 pH.
At 48 the largest potential residual halfway between wall points was
3.3 × 10⁻¹⁴ per unit excitation. The nine-stitch fence gave 116.928101 pH.
This checks the static boundary problem only. Neither calculation includes
plane edges, propagation, or the connection to a trace.

The harmonic solver on ohmx-box gave 88.395735, 88.39561444 and
88.39561371 pH at orders 4, 6 and 8. Rotating by 15° or 22.5° changed
the answer by less than one part in 10¹². A separate stress test at
positions 0, 0.5 and 0.85 mm had **core clearance errors**. The old
eight-point solve failed with nonpositive energy at 0° and succeeded
at 22.5°. Both orientations gave 72.75811 pH at order 4, 72.75695 pH at order 6
and 72.75689 pH at order 8. This tests the
numerical method on disjoint walls and says nothing about manufacturability.

#### Where the coefficients come from

Use angular measure dθ/(2π). For a circular wall of radius r the kernel
is −log r + Σ cos(k(θ−φ))/k for positive integers k. Orthogonality gives
unit self energy to each density 2√k cos(kθ) or 2√k sin(kθ). Only the
constant term carries net current. This explains why the current balance
constraint and exterior filament contributions apply only to that term.

For distinct centers separated by complex displacement D and radii a,b,
expand −Re log(D + a exp(iθ) − b exp(iφ)). Since a+b < |D| the series
converges. At total degree k=m+n>0 the binomial theorem gives
choose(k,m) (−a/D)^m (b/D)^n / k. Integrating each angular factor against
its cosine or sine density multiplies it by √m or i√m respectively
(and likewise for n). The constant density contributes one at order zero.
Taking the real part gives the four entries for a pair of modes.
There are no coefficients fitted to the coupon. Truncating the series
restricts the allowed current distributions, so unresolved narrow gaps
can still overestimate the minimum energy for a fixed current. Compare
resolutions before relying on a small difference. The reference residual
above is sampled and provides no general error bound.

An asymmetric check places the signal at the origin and two grounds at
(0.6, 0) and (0, 0.8) mm. Plated radii are 0.168, 0.118 and 0.218 mm.
At 48 and 60 sources per barrel the reference gives 74.4651734 pH with
50.553397% of the return on the larger ground. The order-eight solve
on ohmx-box agreed within 10⁻⁹ relative inductance and 10⁻⁸ absolute
current fraction. These comparisons all use full spans. They do not test
the filament approximation for a partial overlap.

### Shared via fields

Earlier decks assigned a separate inductor to every signal even when
two signals shared a single return. All accuracy modes now group spanning
barrels by the two actual ground pour IDs, independent of travel direction.
Each end needs one reference. All members therefore have the same eligible
ground stitches. The magnetic gap runs between facing copper surfaces
even for a single spanning signal. The effective wire height near the edge
of an antipad would give different plane heights to different barrels.
Partial spans and multiple references retain individual loop estimates.

For each signal set its wall potential to one and hold all other posts
at zero, with zero net current across the whole group. Reuse the same
angular field matrix for all excitations. Let Y contain the signal currents
and G the stitch currents, with one column per excitation. For unit
current on signal i and zero net current on every other signal, the
potential vector is column i of inverse(Y). Thus the gap inductance
matrix is inverse(Y) times μ₀/(2π) in consistent length units. The
return fractions are columns of −G inverse(Y). These are signed shares
for individual excitations. Actual currents superpose across active lanes.

For multiple signals, estimating each column independently can give
different transfer values when the source and victim exchange roles.
Correcting only the diagonal energy does not remove that first-order
error. Instead, use the current patterns from all excitations as a
basis for the shared field. Let X contain those patterns as columns,
K be the field operator, A contain the post totals by excitation (one
excitation per row), and B be its signal columns. The magnetic energy
for a combination c is proportional to cᵀ E c, with E = Xᵀ K X.
Each solver residual rⱼ is the requested potential minus K xⱼ after
removing the common potential. Every pattern has zero net current,
so Eᵢⱼ = Bᵢⱼ − xᵢᵀ rⱼ. This uses the existing residuals and avoids
another dense field multiplication.

For applied signal voltages v, minimizing ½ cᵀ E c − cᵀ B v gives
E c = B v. The post response is Aᵀ E⁻¹ B, with signal block
Y = Bᵀ E⁻¹ B. The same weights combine the return currents. Check
E and Y for positive energy and reciprocity at the existing relative
tolerance √(machine epsilon). Keeping the patterns and residuals costs
two vectors per signal. The extra dense inverse has one row per signal.

The four-signal, seven-stitch TSX regression on ohmx-box previously
gave a relative mismatch of 1.58419 × 10⁻⁸ against a 1.49012 × 10⁻⁸ limit.
The independent line-source calculation in `tools/reference/posts.py`
prescribes unit currents directly. At 48 and 60 sources per wall its
first mutual is 5.16028459 pH and the second signal's self term is
153.08582216 pH. At all three mesh settings every matrix entry was
within 0.000001 pH of that reference and the signed ground shares summed
to one within 10⁻¹². These are regression tolerances for this particular
static geometry. They do not bound modeling error on a routed board.

Check reciprocity and positive energy, add the exterior lead matrix
and reverse the corresponding row and column
for a reversed route. SPICE gets one K per pair, M / sqrt(L₁ L₂).
Both via records list the other ID, signed henries and coefficient in
`mutualInductances`. The solver omits magnetic coupling between different
groups, mutual capacitance, via-to-trace interaction,
return loss and finite-plane propagation. Distant signals on the same two
pours still interact instantaneously. No distance cutoff is applied.

On ohmx-box the six-layer test places equal barrels at the corners of a
1 mm equilateral triangle. The gap is 0.7332 mm. Any two posts carrying
opposite unit currents have the same magnetic energy by symmetry, so
2L − 2M = L and M = L/2 inside the gap. Holding the second signal at
zero potential gives L − M²/L = 3L/4. Run `python tools/reference/posts.py`
with NumPy to check that last quantity using interior line sources.
At 48 and 60 points per wall the implied M is 393.183573282 pH. The
standard harmonic solve agrees to the digits shown. With exterior leads
the diagonal is 829.048 pH.

#### Exterior lead coupling

Model straight parallel leads on each side of the plane pair as free-space
filaments. The ideal planes isolate opposite sides. For two leads starting
at the same face with lengths a and b and centre spacing d, integrate
`1 / sqrt(d² + (z − z′)²)` over [0,a] × [0,b]. The two squares of sides
a and b minus the unmatched square of side |a − b| contain twice this
integral by symmetry. Each square integral is twice
`F(x) = x asinh(x/d) − (sqrt(x²+d²) − d)`. Multiply the rectangular
integral in mm by μ₀/(4π) × 0.001 to obtain henries. The same kernel
with the plated radius replaces d for self terms. This approximation
omits plane images outside the gap, pad spreading and nearby trace fields.

The two 0.1321 mm leads per signal add 3.48503 pH to the mutual term
on the six-layer coupon, giving 396.66861 pH. Direct midpoint integration
with 256 intervals on each axis agrees within 0.000001 pH. The predicted
open-victim voltage for 1 A at 1 MHz changes from 2.47045 to 2.49234 mV
in quadrature and reverses sign when one route reverses. The test isolates
the magnetic subnetwork. It cannot establish total routed crosstalk.

## DC connectivity

Earlier decks put a 1 GΩ resistor to ground at each coarse wire and
model node. At 1 V that draws 1 nA per node. It can set the potential of
an otherwise floating neighbour, and its total conductance depends on
how many nodes the extraction creates. Assembly now adds none. Provide
real bias paths and terminating components in the board input. A floating
island may leave ngspice with a singular operating point. Even if the
solver converges, its absolute DC potential is unqualified.

Coincident ports and union joins represent the same copper potential.
A spanning forest of zero-volt sources enforces that constraint once per
independent join. The old 1 µΩ series resistors are gone. No contact loss
is modeled. This does not resolve conflicts with other ideal sources in
the input. The change affects deck hashes and can change waveforms.

On ohmx-box, removing the shunts exposed four ngspice startup failures
on the two-trace fixture. Increasing the transient iteration limit did
not fix them. Decks now request [NOOPITER](https://ngspice.sourceforge.io/docs/ngspice-44-manual.pdf#page=299)
from the start. This initializes the operating point with conductance
stepping. It adds no permanent branch to the transient circuit and
does not skip the DC solution. All four affected cases ran to their
expected outcomes, including rejection of the reversed rail. This is a
numerical initialization choice. A nonlinear circuit with several DC
solutions may start on a different branch.

## Candidate layers

The search distance applies to projected XY copper bounds on every layer.
Layer count is not an electrical separation. A thin stack with an unused
inner layer can still couple strongly across it. This can bring more nets,
vias and driver declarations into a run. Limiting the XY search can still
omit coupling. Scoped nets are candidates, not evidence of nonzero coupling.

For angled pairs, the local cross section treats a reference surface between
or touching the two conductor spans as an ideal shield. A TSX crossing
from top to inner2 admits electrostatic coupling through an empty inner1
and suppresses it with a continuous inner1 ground pour, in either trace
order. This local approximation omits aperture and edge fringing and
oblique magnetic coupling.

## Two-plane kernel at large separation

The parallel-plane Green function decays continuously. The implementation
used to drop all terms past 200 plane spacings. At mid-height, the
potential kernel for vanishing horizontal panels separated by x plane
spacings is log(coth(πx/2))/(2π). With q = exp(−πx) this is
(q + q³/3 + q⁵/5 + …)/π. Beyond 200 spacings these values are tiny even
compared with double-precision relative rounding at unit scale. Removing
the cutoff improves mathematical consistency. No measurable receiver
voltage change is expected.

To avoid overflow above log(Number.MAX_VALUE) in the dimensionless
horizontal coordinate u, scale both numerator and denominator by
q = exp(−abs(u)). Then q(cosh(u) − cos(v)) equals
(1 − q)²/2 + 2q sin²(v/2). The scaled expression continues into the
subnormal range until floating-point underflow. The direct test exercises
201 and 228 spacings and checks underflow at 300.

The four-point integration constants shared with the angled-wire
calculation are mathematical quadrature values. Regenerate the nodes
as ±sqrt((15 ± 2sqrt(30))/35) and their respective weights as
(18 ∓ sqrt(30))/36. The weights sum to two on [−1, 1].
