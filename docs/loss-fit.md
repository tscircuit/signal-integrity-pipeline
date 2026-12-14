# Reproducing the loss tables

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

## Assumption audit

The initial scope at b5e6d2f2 was 33 table entries without a checked-in
regenerator and five rules without independent physical error bounds.
All 33 entries now regenerate. The invented return geometry is removed. Four rules still need justification to
reach zero in this scope. This is not a repository-wide count.

| Rule | What it does and what remains unknown |
|---|---|
| 0.5% coupling screen | Bounds normalized local coupling, with no bound on cumulative victim voltage. |
| Eight return stitches | Limits matrix size. Additional posts can still change sharing. |
| 10 mm missing return | Removed along with the assumed 0.15 mm drill. An unresolved transfer blocks receiver margins. |
| 10 mV resolution screen | Absolute waveform comparison. No receiver-specific noise budget. |
| 1% bit-time screen | One nominal bit-grid step. No receiver-specific setup or hold budget. |
