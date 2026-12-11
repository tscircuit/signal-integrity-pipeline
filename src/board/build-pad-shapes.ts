import type { Face } from "@flatten-js/core"
import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { Polygon } from "graphics-debug"
import type { SourcePortId } from "./ids"
import { getPadOutline } from "./plan/get-pad-outline"
import type { PlanPorts } from "./plan/index-plan-ports"
import { sampleFacePoints } from "./sample-face-points"

/** Draw the active pads and the holes within plated through contacts. */
export function buildPadShapes({
  db,
  unitMm,
  active,
  ports,
}: {
  db: CircuitJsonUtilObjects
  unitMm: number
  active: ReadonlySet<SourcePortId>
  ports: PlanPorts
}): Polygon[] {
  const shapes: Polygon[] = []
  const sourcePortIdByPcbPortId = new Map(
    db.pcb_port.list().map((port) => [port.pcb_port_id, port.source_port_id]),
  )
  for (const pad of [...db.pcb_smtpad.list(), ...db.pcb_plated_hole.list()]) {
    const sourcePortId = sourcePortIdByPcbPortId.get(pad.pcb_port_id || "")
    const port = sourcePortId && ports.get(sourcePortId)
    let fill = "#cbd5e1"
    let stroke = "#94a3b8"
    if (sourcePortId && active.has(sourcePortId)) {
      fill = "#64748b"
      stroke = "#334155"
    }
    let label: string = pad.type
    if (port) label = `${port.label} (${port.sourcePortId})`
    const shape = getPadOutline({ db, pad })
    for (const island of shape.splitToIslands()) {
      const [outer, ...holes] = island.faces as Iterable<Face>
      if (!outer) continue
      shapes.push({
        points: sampleFacePoints(outer),
        fill,
        stroke,
        strokeWidth: unitMm * 0.22,
        layer: "pads",
        label,
      })
      for (const hole of holes)
        shapes.push({
          points: sampleFacePoints(hole),
          fill: "#fff",
          stroke: "none",
          layer: "pads",
        })
    }
  }
  return shapes
}
