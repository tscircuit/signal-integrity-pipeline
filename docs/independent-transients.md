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
