import type { Die, DiePad, Probe } from "../../model"
import { fail } from "../diagnostics"

/**
 * Record receiver waveforms at their die pads under the same names: single-ended against the die
 * ground, differential as die P - N. Probes at other ports (a quiet driver's near end) stay at the pin.
 */
export function probesAtReceiverDie({
  probes,
  pads,
  receiverPorts,
}: {
  probes: readonly Probe[]
  pads: Die["pads"]
  receiverPorts: ReadonlySet<Probe["signalSourceId"]>
}): Probe[] {
  return probes.map((probe) => {
    if (!receiverPorts.has(probe.signalSourceId)) return probe
    const pad: DiePad | undefined = pads[probe.signalSourceId]
    if (!pad)
      fail("ibis_contract", `Missing receiver die pad for ${probe.name}`)
    let referenceNode = pad.groundNode
    let referenceSourceId = pad.groundSourceId
    const negative = probe.referenceSourceId
    if (negative !== null && receiverPorts.has(negative)) {
      const negativePad: DiePad | undefined = pads[negative]
      if (!negativePad)
        fail("ibis_contract", `Missing negative die pad for ${probe.name}`)
      referenceNode = negativePad.padNode
      referenceSourceId = negative
    }
    return {
      ...probe,
      signalNode: pad.padNode,
      referenceNode,
      referenceSourceId,
    }
  })
}
