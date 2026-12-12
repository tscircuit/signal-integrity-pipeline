import { type CircuitJson, stackupFromCircuitJson } from "../board"
import { validateIbisPackageBindings } from "./ibis-package-bindings"
import type { NumericalSettings } from "./modeling"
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
  pruned,
  signalPins,
  scopedPins,
  traceContacts,
}: {
  pruned: PrunedIbisModels
  signalPins: Pick<SignalPins, "connectivity" | "rails" | "reference">
  scopedPins: Pick<ScopedSignalPins, "copperScope" | "retained">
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
    throw new Error(
      "<simulation.pcbtransientchannelsimulation> needs explicit stackup dielectric constants.",
    )
  }
  if (copperScope.extractedPcbViaIds.length && !stack.viaPlatingMm) {
    throw new Error(
      "pcb_stackup must specify plated_hole_copper_thickness for routed vias",
    )
  }
  const settings: NumericalSettings = {
    traceContacts,
    copperScope,
    channelReference: { sourcePortId: reference },
  }
  const {
    circuit,
    dcRailSourceIds,
    supplies,
    warnings: supplyWarnings,
  } = withChannelSimulationSupplies({
    ...pruned,
    connectivity,
    retained,
    reference,
  })
  const ranges: [string, { lowV: number; highV: number }][] = []
  for (const { port, buffer } of pruned.pins.values()) {
    if (!buffer.voltage || buffer.pullupReference || buffer.pulldownReference)
      continue
    const [typical, minimum, maximum] = buffer.voltage
    if (typical === null || minimum === null || maximum === null) continue
    const lowV = Math.min(minimum, maximum)
    const highV = Math.max(minimum, maximum)
    if (lowV < highV && typical >= lowV && typical <= highV)
      ranges.push([port, { lowV, highV }])
  }
  if (ranges.length) settings.railRanges = Object.fromEntries(ranges)
  if (dcRailSourceIds.length) settings.dcRailSourceIds = dcRailSourceIds
  if (supplies.length) settings.supplies = supplies
  settings.passiveComponents = retainedPassiveComponents({
    circuit,
    copperScope,
    pins: pruned.pins,
    retained,
    rails,
  })
  return { circuit, settings, warnings: [...warnings, ...supplyWarnings] }
}
