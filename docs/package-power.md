# Can the pipeline select a supply model automatically?

A package path and a power-aware buffer answer different questions. Package
resistance and inductance can move a die rail. Predicting how the buffer
responds to that movement requires separate device data and converter support.

## Current behavior

[Channel compilation](../src/simulation/channel-netlist.ts) requests package
rails for every compiled component when the retained circuit has a voltage
source or the caller supplies an R/L object for `supplyImpedance`. With only inferred supplies and `"ideal"` the converter
biases die rails with ideal sources. The trigger alone cannot verify the
source, return or parasitics of every rail. A zero-resistance, zero-inductance
feed is an explicit ideal-board experiment.

The [pinned converter](https://github.com/tscircuit/ibis-to-spice/tree/5f3e2f225cc8c34d85b5b6c6854d94db408a533d)
uses live reference voltages for current lookup while retaining switching
weights calculated at the selected corner bias. A package connection does
not enable supply-dependent switching or add on-die bypass capacitance.

## Evidence needed per buffer and rail

| Question | Evidence and limit |
|---|---|
| Which die bus feeds this device? | Check the drive, clamp and external references against [IBIS 7.2 pin mapping](https://ibis.org/ver7.2/ver7_2.pdf#page=48) or explicit verified bindings. Equal voltages or a shared board net cannot identify separate internal buses. |
| Which package branches exist? | Check [package and pin data](https://ibis.org/ver7.2/ver7_2.pdf#page=33) for matrix coverage, per-pin overrides and package defaults. Inspect `compiled.evidence.assembly[].metadata.packageRails.railPins` for mapped pins, nodes, package elements, die bias sources and parallel branches. A direct terminal may have no modeled package impedance. Avoid counting a merged bus twice. |
| What connects the board supply to the die? | Verify each source, return, board impedance and bypass network independently. [On-die power distribution](https://ibis.org/ver7.2/ver7_2.pdf#page=42) is optional. Signal pin capacitance cannot substitute for rail decoupling. |
| Does drive strength track voltage? | Check [ISSO PU and ISSO PD](https://ibis.org/ver7.2/ver7_2.pdf#page=91) for the applicable pull devices, bias range and selected column. The pinned converter does not implement these tables. |
| Is switching supply current known? | [Composite Current](https://ibis.org/ver7.2/ver7_2.pdf#page=107) is fixture- and edge-specific. It includes currents that can already be modeled. Adding it directly risks double counting. The converter does not implement this correction. |

For automatic package selection, require unambiguous bus assignments,
supported parasitics and verified feeds and returns for every participating
rail of the component. The converter switches the whole component together.
If evidence is incomplete, report the missing mappings, excluded balls,
ideal terminals and unsupported data. Keep an explicit sensitivity run
separate from a verified model. A rail-range excursion further limits
interpretation. Staying inside the range cannot validate the switching weights.

## Vendor coverage checked

A read-only inventory of the six local vendor files found no Pin Mapping,
ISSO, Composite Current or on-die power distribution models. Four files
provided individual supply pin parasitics. The two DDR examples rely on
package defaults for supply pins. The AM335x matrix did not cover supply
or ground pins. These findings apply only to those files. Neither an IBIS
version string nor a package matrix establishes power-aware support.

## Explicit die bypass

Use an independently characterized series RLC equivalent across a buffer's
pullup and pulldown rails. Select one signal per rail pair. All buffers on
that pair share the branch, regardless of the number of package balls.
Keep the board-side capacitor separate. Supply effective values in ohms,
henries and farads. Zero resistance or inductance explicitly idealizes it.

```ts
input.supplyImpedance = {
  resistanceOhms: boardR,
  inductanceH: boardL,
  dieBypass: [{
    signal: { component: "TX", port: "DQ" },
    resistanceOhms: dieR,
    inductanceH: dieL,
    capacitanceF: dieC,
  }],
}
```

Each selector must resolve in every scoped simulation in this run.
For repeated names use `signal: { sourcePortId }`. Assembly looks up
`metadata.packageRails.buffers` and checks both package branches before
placing the branch inside the corresponding converter wrapper. A missing
port raises `pin_mapping`, an unmodeled package path raises
`supply_reference`, and duplicate pairs or invalid values raise
`electrical_input`. Use the structured subjects for the affected input.
The plan manifest and `compiled.evidence.supply_impedance` retain the
declaration. Omission preserves the original deck.

Check that the supplied impedance excludes any bypass already present.
The model assumes one lumped branch per pair, no spatial die grid and
fixed switching weights. Never derive die capacitance from signal-pin
capacitance, rail excursion or the desired timing result.

### Transmitter sensitivity on ohmx-box

This synthetic experiment uses the parallel-ball DDR coupon at 800 Mbps,
20 ns, standard resolution, typical column, ideal board feed and 14
received strobe edges. Only the transmitter gets a bypass. Two decade-spaced
ideal capacitors (zero series resistance and inductance) illustrate sensitivity.
Neither is a vendor value or a proposed default. To reproduce, run the
native die-bypass test and repeat with `<DdrStrobe parallel slowStrobe />`.

| Strobe | Die capacitor | TX rail (V) | RX rail (V) | Minimum data margin (mV) | Before / after (ps) |
| --- | --- | --- | --- | --- | --- |
| 12 mA | 100 pF | 1.442–1.560 | 1.426–1.579 | 333 | 565 / 624 |
| 12 mA | 1 nF | 1.490–1.510 | 1.426–1.581 | 340 | 568 / 626 |
| 9 mA | 100 pF | 1.439–1.558 | 1.442–1.565 | 306 | 651 / 538 |
| 9 mA | 1 nF | 1.491–1.509 | 1.440–1.565 | 308 | 654 / 540 |

Both 12 mA receiver rails exceed the 1.575 V vendor limit. Those rows
are diagnostic only. At 100 pF the two minima sum to about 1,189 ps
for either drive. The weaker strobe mostly moves the sampling point.
Minima can come from different edges. Their sum is a conservative
interval around the clock, with no setup, hold or jitter budget deducted.
These four runs cannot select a drive strength or establish a physical
die impedance.
