import type { Face } from "@flatten-js/core"
import {
  type CircuitJsonUtilObjects,
  getPourPolygon,
} from "@tscircuit/circuit-json-util"
import { getPourIslands } from "./get-pour-islands"
import { type PlanPolygon, planPourFills } from "./plan-visual-types"
import { sampleFacePoints } from "./sample-face-points"

/** Draw copper pours with rail-specific, translucent fills. */
export function buildPourShapes({
  db,
  unitMm,
}: {
  db: CircuitJsonUtilObjects
  unitMm: number
}): PlanPolygon[] {
  const shapes: PlanPolygon[] = []
  for (const pour of db.pcb_copper_pour.list()) {
    const net = db.source_net.get(pour.source_net_id || "")
    let label = `Copper (${pour.layer})`
    if (net?.name) label = `${net.name} copper (${pour.layer})`
    let fill: string = planPourFills.gray
    if (net?.is_power === true && net.is_ground !== true)
      fill = planPourFills.pink
    for (const island of getPourIslands(getPourPolygon(pour))) {
      const [outer, ...holes] = island.faces as Iterable<Face>
      shapes.push({
        points: sampleFacePoints(outer),
        holes: holes.map(sampleFacePoints),
        fill,
        stroke: "#cbd5e1",
        strokeWidth: unitMm * 0.26,
        layer: "pours",
        label,
      })
    }
  }
  return shapes
}
