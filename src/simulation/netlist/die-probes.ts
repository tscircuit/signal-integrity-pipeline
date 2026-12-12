import type { Netlist, Probe } from "../../model"
import { fail } from "../diagnostics"
import { routedNode } from "../routed-node"
import { spiceWords } from "./spice-words"

/** Map converter XBUF signal, PU_REF and PD_REF terminals to ngspice vectors inside the package. */
export function dieProbes({
  netlist,
  offset,
}: {
  netlist: Netlist
  offset: number
}): Probe[] {
  const result: Probe[] = []
  const pads = new Map<Probe["signalSourceId"], string>()
  const pairs = new Map<number, Probe["signalSourceId"]>()
  for (const [i, model] of netlist.models.entries()) {
    /** Resolve exposed terminals on the board and internal nodes in the instance. */
    const node = (terminal: string): string => {
      const id = model.spicePinMapping[terminal]
      if (id !== undefined) return routedNode({ nodeMap: netlist.nodeMap, id })
      if (terminal === "0") return "0"
      return `xibis${i}.${terminal.toLowerCase()}`
    }
    for (const line of model.source.split("\n")) {
      if (!line.startsWith("XBUF")) continue
      const [instance, pad, up, down] = spiceWords(line)
      const index = instance.slice("XBUF".length)
      const port = model.spicePinMapping[`PAD${index}`]
      const pin = model.metadata.pins.find((p) => p.port === port)
      if (!pin || !pad || !up || !down)
        fail("ibis_contract", "Unrecognized converter buffer terminals")
      pads.set(port, node(pad))
      const board = netlist.probes.find((p) => p.signalSourceId === port)
      const referenceNode = node(down)
      if (board) {
        if (
          board.referenceSourceId &&
          board.referenceSourceId !== pin.references.pulldown
        )
          pairs.set(result.length, board.referenceSourceId)
        result.push({
          ...board,
          name: `${board.name}_DIE`,
          simulationVoltageProbeId: `die_${i}_${index}`,
          column: offset + result.length + 1,
          signalNode: node(pad),
          referenceNode,
          referenceSourceId: pin.references.pulldown,
        })
      }
      if (up === down) continue
      result.push({
        name: `DIE_RAIL_${i}_${index}`,
        simulationVoltageProbeId: `die_rail_${i}_${index}`,
        column: offset + result.length + 1,
        signalNode: node(up),
        referenceNode,
        signalSourceId: pin.references.pullup,
        referenceSourceId: pin.references.pulldown,
        dieRailPort: port,
      })
    }
  }
  // The opposite receiver can appear later in this or a separate wrapper.
  return result.map((probe, i) => {
    const referenceSourceId = pairs.get(i)
    if (!referenceSourceId) return probe
    const referenceNode = pads.get(referenceSourceId)
    if (!referenceNode)
      fail("ibis_contract", `Missing negative die pad for ${probe.name}`)
    return { ...probe, referenceSourceId, referenceNode }
  })
}
