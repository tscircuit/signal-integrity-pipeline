import {
  type CircuitJsonUtilObjects,
  roundedRectangle,
} from "@tscircuit/circuit-json-util"
import type { Polygon } from "graphics-debug"
import { getFacePolygons } from "./get-face-polygons"

/** Draw component bodies and carry their names into label placement. */
export function buildComponentShapes({
  db,
  unitMm,
}: {
  db: CircuitJsonUtilObjects
  unitMm: number
}): Polygon[] {
  const shapes: Polygon[] = []
  const names = new Map(
    db.source_component
      .list()
      .map((component) => [component.source_component_id, component.name]),
  )
  for (const component of db.pcb_component.list()) {
    if (component.width <= 0 || component.height <= 0) continue
    const shape = roundedRectangle(
      component.center,
      component.width,
      component.height,
      0,
      component.rotation,
    )
    const name = names.get(component.source_component_id)
    let layer = "bodies"
    if (name) layer = "parts"
    shapes.push({
      points: getFacePolygons(shape).flat(),
      fill: "rgba(241,245,249,0.18)",
      stroke: "#94a3b8",
      strokeWidth: unitMm * 0.32,
      layer,
      label: name || component.pcb_component_id,
    })
  }
  return shapes
}
