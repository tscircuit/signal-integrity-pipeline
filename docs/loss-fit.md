# Reproducing the loss tables

## What can I check with a calculator?

At 1 GHz the [skin depth of a good conductor](https://eng.libretexts.org/Bookshelves/Electrical_Engineering/Electronics/Fundamentals_of_Microwave_and_RF_Design_%28Steer%29/05%3A_Extraordinary_Transmission_Line_Effects/5.02%3A_Frequency-Dependent_Characteristics)
is δ = 1/√(π f μ σ). Use [vacuum permeability](https://physics.nist.gov/cuu/pdf/all.pdf)
μ ≈ 4π × 10⁻⁷ H/m for nonmagnetic copper. Conductivity σ = 58 million
S/m is the pipeline's assumed material value. Actual foil varies.

* The current density falls to 1/e of its surface value in **2.09 µm**.
* A smooth, thick copper surface has resistance 1/(σδ) = **8.250 mΩ
  per square**. A square means equal length and width with uniform current
  across that width on one face. A real trace also has edges and a return.
* Quadruple the frequency and the skin depth halves, doubling the resistance.
  At 1 GHz the unshifted five- and nine-pole tables give 7.875 and 8.255 mΩ
  per square. Neither value is a measured trace resistance.

A SPICE resistor alone cannot follow that square-root law. Each pole adds a
parallel resistor and inductor with a time constant 1/(2πp) seconds. Their
series sum approximates the curve. The dimensionless weights depend on
which band and how many branches we choose. No individual weight is a
material property. The dielectric uses separate resistor-capacitor branches.
For example, 1 pF with assumed loss tangent 0.02 gives a target conductance
2π f C tanδ = 125.7 µS at 1 GHz.

## Regeneration

Run from the repository root. This is offline tooling. The pipeline reads
rounded coefficients and incurs no optimization cost.

```sh
OPENBLAS_NUM_THREADS=1 uv run --python 3.14 --with numpy==2.5.5 --with scipy==1.18.1 python tools/reference/loss.py
```

The script prints all 33 numbers and compares them with the source at six
significant digits. Different math libraries can affect the last digit of
a nonlinear optimization. Review discrepancies before replacing a table.
No measured waveforms, routed decks or board-specific corrections enter the fit.

## Equations

For pole frequency p and test frequency f, set x = p/f. A unit skin weight
multiplies √(2πp) times jf/(p+jf). Dividing by √f gives the normalized
resistance basis R = √(2πx)/(1+x²) and reactance basis X = xR.
Both sums target one for the ideal good-conductor surface impedance.

A unit dielectric weight contributes C = x²/(1+x²) and normalized
conductance G = x/(1+x²). Its negative derivative −dC/d ln f is 2G².
The constant loss tangent model targets a conductance sum of one and a
slope sum of 2/π. Call the normalized slope basis S = πG². The local
dispersion test divides the weighted sum of S by the weighted sum of G.
Differentiating exactly exposes a 5.108% error missed by the old forward
difference in the original five-pole band.

## Optimization and limits

For nine poles, preserve the historical log-frequency grid from 10^6.25 to
10^10.5 Hz. The grid extends beyond both band edges to approximate the
missing tails. Nonnegative least squares on 201 logarithmically spaced
frequencies from 10 MHz to 5 GHz reproduces all 18 weights. Fit R and X
together, then G and S together with equal weight per residual.

For five poles, start at equal log spacing across 20 MHz to 2.5 GHz.
The integrals of R and G over all log frequency are π^(3/2) and π/2,
so dividing the log step by these integrals initializes the weights.
Optimize positive frequencies and weights in log space. Minimize the
second, fourth and eighth powers of normalized residuals in sequence
to initialize a constrained minimax solve. The final objective minimizes
the largest absolute relative error in R, X, X/R, G and S/G at 201 points,
including the endpoints. Also constrain shifted R, X and X/R relative to
the nine-pole model on every other frequency and 51 evenly spaced
crossovers from 0 through 25 MHz. For crossover h, replace p by p+h in
the denominator and multiply the original impedance weight by p/(p+h).
This implements Z(s+h)−Z(h) in consistent frequency units.

The ohmx-box check of rounded coefficients sampled 10,001 frequencies.
The shifted check used 1,001 frequencies by 101 crossover values.

| Maximum sampled relative error | R | X | X/R | G | S/G |
|---|---:|---:|---:|---:|---:|
| Nine poles vs equations | 0.777% | 0.498% | 0.769% | 0.173% | 0.965% |
| Five poles vs equations | 4.866% | 4.866% | 4.649% | 4.866% | 4.868% |
| Five vs nine, shifted | 4.866% | 4.731% | 4.872% | — | — |

These are sampled maxima rounded upward. The fit trades some individual
errors for a smaller worst error. The 1% and 5% targets are numerical
budgets. The grids, bands and pole counts are engineering choices. There
is no continuous error proof, out-of-band guarantee or receiver accuracy
bound. The shifted comparison inherits any errors in the nine-pole model.

## Where the comparison fails

The conductor model interpolates between DC resistance and high-frequency
skin loss. Write S for the resistance coefficient in Ω/√Hz and
h = (Rdc/S)²/2 in Hz. The target impedance divided by S√f is
√(2(h/f + j)). This interpolation matches both limits. It does not solve
the current distribution in a rectangular trace.

The table comparison above subtracts the fitted value at the real shift.
It can agree even when **both** tables miss that value. Adding DC back and
checking total resistance against the square root on the same shifted grid
gives **7.17%** maximum sampled error for five poles and **7.76%** for nine
(rounded up). The 5% table comparison cannot bound this error.

On ohmx-box, native ngspice with the standard TwoTraceBoard, 50 Mbps,
40 ns, pattern 01 and 1 mm nearby scope gave a maximum DATA_0 change of
0.629 mV between the original and regenerated five-pole tables. Forcing
nine poles alone changed the regenerated result by 0.889 mV. These are
linear interpolations on the union of sample times. This one short route
cannot establish which waveform is physically closer.

## Assumption audit

The initial scope at b5e6d2f2 was 33 table entries without a checked-in
regenerator and five rules without independent physical error bounds.
All 33 entries regenerate from the equations above. At commit 5aa315ea
the missing return geometry was removed, leaving four of the five rules.
Two further changes affect that count when included. [#334](https://github.com/tscircuit/signal-integrity-pipeline/pull/334)
removes the stitch limit in every mode. [#331](https://github.com/tscircuit/signal-integrity-pipeline/pull/331)
removes the coupling cutoff in refined and checked runs. Together they
leave three rules across all modes, including two in checked runs.
The two resolution screens apply only when checking multiple trials.
This audit covers just the five rules below. A numerical fit to an
equation cannot establish the equation's accuracy for a board.

| Rule | What it does and what remains unknown |
|---|---|
| 0.5% coupling screen | Standard can discard individually weak pairs without bounding cumulative victim voltage. |
| Eight return stitches | The cap changed the result when two equally distant stitches exchanged places. Including all posts costs quadratic memory. |
| 10 mm missing return | Removed along with the assumed 0.15 mm drill. An unresolved transfer blocks receiver margins. |
| 10 mV resolution screen | Absolute waveform comparison. No receiver-specific noise budget. |
| 1% bit-time screen | One nominal bit-grid step. No receiver-specific setup or hold budget. |
