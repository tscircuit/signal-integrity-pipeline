import { type CircuitJson, stackupFromCircuitJson } from "../board"
import { fail } from "./diagnostics"
import { validateIbisPackageBindings } from "./ibis-package-bindings"
import type { NumericalSettings } from "./modeling"
import { parallelRailPins } from "./parallel-rail-pins"
import type { ScopedSignalPins } from "./scoped-signal-pins"
import { retainedPassiveComponents } from "./signal-loads"
import type { SignalPins } from "./signal-pins"
import { withChannelSimulationSupplies } from "./supplies"
import type { PrunedIbisModels } from "./with-used-ibis-models"

/** Numerical settings and the pruned circuit with its supplies. */
interface SuppliedSignalSettings {
  circuit: CircuitJson
  settings: NumericalSettings
  warnings: string[]
}

/** Check the stackup and prepare numerical settings with supplies and retained loads. */
export function prepareSignalSettings({
  ibisCorner,
  pruned,
  signalPins,
  scopedPins,
  traceContacts,
}: {
  ibisCorner: NumericalSettings["ibisCorner"]
  pruned: PrunedIbisModels
  signalPins: Pick<SignalPins, "connectivity" | "rails" | "reference">
  scopedPins: Pick<ScopedSignalPins, "copperScope" | "retained" | "pins">
  traceContacts: NumericalSettings["traceContacts"]
}): SuppliedSignalSettings {
  const { connectivity, rails, reference } = signalPins
  const { copperScope, retained } = scopedPins
  const warnings = validateIbisPackageBindings({
    pins: pruned.pins,
    connectivity,
  })
  const stack = stackupFromCircuitJson(pruned.circuit)
  if (!stack.relativePermittivity) {
    fail(
      "stackup",
      "<simulation.pcbtransientchannelsimulation> needs explicit stackup dielectric constants.",
    )
  }
  if (copperScope.extractedPcbViaIds.length && !stack.viaPlatingMm) {
    fail(
      "stackup",
      "pcb_stackup must specify plated_hole_copper_thickness for routed vias",
      {
        subjects: copperScope.extractedPcbViaIds.map((id) => ({
          kind: "record",
          id,
        })),
      },
    )
  }
  const settings: NumericalSettings = {
    ibisCorner,
    traceContacts,
    copperScope,
    channelReference: { sourcePortId: reference },
  }
  const {
    circuit,
    dcRailSourceIds,
    dieRailVoltages,
    supplies,
    warnings: supplyWarnings,
  } = withChannelSimulationSupplies({
    ...pruned,
    connectivity,
    retained,
    reference,
  })
  const { parallel, warnings: railWarnings } = parallelRailPins({
    pins: scopedPins.pins,
    connectivity,
  })
  if (Object.keys(parallel).length) settings.parallelRailPins = parallel
  const ranges: [string, { lowV: number; highV: number }][] = []
  for (const { port, buffer } of pruned.pins.values()) {
    // Match the converter's PU_REF and PD_REF defaults without requiring
    // unused clamp tables to have complete min and max columns.
    const up = buffer.pullupReference ?? buffer.voltage
    let down = buffer.pulldownReference
    if (!down && buffer.voltage) down = [0, 0, 0]
    if (!up || !down) continue
    const [typical, minimum, maximum] = up.map((value, i) => {
      const ground = down[i]
      if (value === null || ground === null) return Number.NaN
      return value - ground
    })
    if (![typical, minimum, maximum].every(Number.isFinite)) continue
    const lowV = Math.min(minimum, maximum)
    const highV = Math.max(minimum, maximum)
    if (lowV < highV && typical >= lowV && typical <= highV)
      ranges.push([port, { lowV, highV }])
  }
  if (ranges.length) settings.railRanges = Object.fromEntries(ranges)
  if (dcRailSourceIds.length) settings.dcRailSourceIds = dcRailSourceIds
  if (Object.keys(dieRailVoltages).length)
    settings.dieRailVoltages = dieRailVoltages
  if (supplies.length) settings.supplies = supplies
  settings.passiveComponents = retainedPassiveComponents({
    circuit,
    copperScope,
    pins: pruned.pins,
    retained,
    rails,
  })
  return {
    circuit,
    settings,
    warnings: [...warnings, ...supplyWarnings, ...railWarnings],
  }
}
