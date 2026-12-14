# Independent transient verification

The supplied AM3352 DDR126 read and write decks use linear loads, ideal
reference voltage and 46 lossless lines. The clock termination joins two
lines, leaving 45 independent jobs. These private input decks are excluded
from the repository. The small synthetic test in
`tests/simulation/independent/solve-independent/native.test.ts` exercises
the same grouping with three lines.

On ohmx-box with ngspice 42 and Bun 1.3.10, both 322 ns runs retained the
original 10 ps transient maximum and produced 97 vectors of 64,401 samples
on the requested 5 ps grid. Wall times cover parsing through merged arrays,
excluding export to disk. Each is a single observation, sensitive to load.

| Direction | One worker | Ten workers | Upper bound on observed voltage difference from Python split |
| --- | ---: | ---: | ---: |
| Read | 6.53 s | 4.02 s | 2.23 × 10⁻¹⁶ V |
| Write | 6.55 s | 2.78 s | 2.23 × 10⁻¹⁶ V |

Local independent runs now read real native-endian doubles from ngspice.
Base64 carries the bytes through the string-based runner interface. The
reader rejects malformed sizes and non-finite samples. Both processes must
use the same byte order. Other runners retain ASCII transport, as do routed
runs. The earlier ten-worker ASCII runs took 4.85 s and 4.06 s respectively.
Decimal conversion can change the last digits of interpolated voltages.
The merged export remains ASCII. ngspice loaded the exported read file
with all 64,401 time points.

The SHA-256 over ordered vector names and double-precision samples matched
between worker counts for each direction. The separate Python runner read
native binary raw files, interpolated in NumPy and formed three differences.
Comparing every vector by name gave identical timestamps. This checks the
partition and interpolation against the supplied method. Neither run
establishes accuracy against hardware or a completed monolithic solve.

Use the README example for each deck at one and ten workers. The worker
limit controls simultaneous processes and peak memory. The merged grid
requires space proportional to samples times saved vectors. Serial and
parallel modes both split the same way. An electrically connected deck
stays one job. No board geometry, driver model or timing requirement is
inferred from these files.

## Opting into fewer line breakpoints

`relaxLineBreakpoints: true` adds `REL=2` only to lossless T elements.
The [ngspice line acceptance code](https://github.com/ngspice/ngspice/blob/master/src/spicelib/devices/tra/traacct.c)
compares the change between consecutive slopes a and b with a relative
term plus an absolute tolerance. Since |a − b| ≤ 2 max(|a|, |b|), a factor
of two suppresses this trigger in exact arithmetic with positive absolute
tolerance. The factor comes from that inequality. It is neither an error
bound nor a fitted board parameter. The engine may take fewer steps near
delayed edges. Global RELTOL, line delays and transient limits are unchanged.

On ohmx-box we repeated both modes six times per private DDR126 deck,
alternating order, with ten workers, 45 jobs, 10 ps maximum step and the
same 5 ps output grid. These new paired medians include the first run
(3.095 s for relaxed read) and exclude export. Use these paired timings for
the comparison because load differed from the earlier single measurements.

| Deck | Default | REL=2 | Speedup | Max change | Root mean square change | Max crossing shift |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Read | 1.608 s | 0.900 s | 1.79× | 0.948 mV | 0.085 mV | 0.320 ps |
| Write | 1.586 s | 0.719 s | 2.21× | 0.959 mV | 0.088 mV | 0.320 ps |

Compare every sample of the 96 voltage and difference vectors. Interpolate
crossings linearly at the deck's 0.75 V reference for single-ended voltages
and zero for differences. Match by vector, direction and order. Counts agreed
for all 5,226 read and 5,228 write crossings. Sub-grid shifts describe the
interpolated signals only. These thresholds are comparison markers.

As a separate numerical check, change only the last argument of `.tran`
to 2.5 ps with default line breakpoints. Against this finer run the largest
read/write differences were 1.019/1.189 mV for default and 1.264/1.374 mV
for relaxed. Worst crossing shifts were 0.321 and 0.421 ps respectively.
Even a 5 ps maximum step with default breakpoints differed from 2.5 ps by
up to 0.362 mV. These are observed differences on two decks. A finer run
still has discretization error. No automatic rule can guarantee equivalent
results on other inputs. Recheck close decisions with default breakpoints
and a smaller maximum step.
