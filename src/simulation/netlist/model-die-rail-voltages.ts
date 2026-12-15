import type { IbisReferencePorts } from "@tscircuit/ibis-to-spice"
import type { Modeling } from "../../model"

/** Keep the declared die rail voltages that land on this model's IBIS reference ports. */
export function modelDieRailVoltages({
  references,
  dieRailVoltages,
}: {
  references: Record<string, IbisReferencePorts>
  dieRailVoltages: Modeling["dieRailVoltages"]
}): Record<string, number> {
  const ports = new Set<string>()
  for (const pinReferences of Object.values(references)) {
    for (const port of Object.values(pinReferences)) {
      if (port !== undefined) ports.add(port)
    }
  }
  const voltages: Record<string, number> = Object.create(null)
  for (const [port, volts] of Object.entries(dieRailVoltages ?? {})) {
    if (ports.has(port)) voltages[port] = volts
  }
  return voltages
}
