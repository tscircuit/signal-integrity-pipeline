import type { Die, DiePad, DieRail, Netlist, Probe } from "../../model"
import { fail } from "../diagnostics"
import { converterNode } from "./converter-node"
import { spiceWords } from "./spice-words"

/** Read converter XBUF signal, PU_REF and PD_REF terminals inside each package. */
export function dieNodes({ netlist }: { netlist: Netlist }): Die {
  const pads: Record<Probe["signalSourceId"], DiePad> = Object.create(null)
  const rails: DieRail[] = []
  for (const [modelIndex, model] of netlist.models.entries()) {
    for (const line of model.source.split("\n")) {
      if (!line.startsWith("XBUF")) continue
      const [instance, pad, up, down] = spiceWords(line)
      const index = instance.slice("XBUF".length)
      const port = model.spicePinMapping[`PAD${index}`]
      const pin = model.metadata.pins.find((p) => p.port === port)
      if (!pin || !pad || !up || !down)
        fail("ibis_contract", "Unrecognized converter buffer terminals")
      const pulldownNode = converterNode({
        netlist,
        modelIndex,
        terminal: down,
      })
      pads[port] = {
        padNode: converterNode({ netlist, modelIndex, terminal: pad }),
        groundNode: pulldownNode,
        groundSourceId: pin.references.pulldown,
      }
      if (up === down) continue
      rails.push({
        name: `DIE_RAIL_${modelIndex}_${index}`,
        simulationVoltageProbeId: `die_rail_${modelIndex}_${index}`,
        port,
        pullupNode: converterNode({ netlist, modelIndex, terminal: up }),
        pulldownNode,
        pullupSourceId: pin.references.pullup,
        pulldownSourceId: pin.references.pulldown,
      })
    }
  }
  return { pads, rails }
}
