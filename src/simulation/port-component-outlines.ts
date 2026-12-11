import type { PcbPort } from "circuit-json"
import type { GraphicsObject } from "graphics-debug"
import { routeOutline } from "../board"
import type { PortOutlineContext } from "./channel-netlist-shared"

/** Outline the parts that own the selected ports. */
export function portComponentOutlines({
  ports,
  color,
  label,
  context,
}: {
  ports: Iterable<PcbPort["source_port_id"]>
  color: string
  label: string
  context: PortOutlineContext
}): NonNullable<GraphicsObject["polygons"]> {
  const outlines: NonNullable<GraphicsObject["polygons"]> = []
  const { pcbPorts, components, unit } = context
  for (const id of new Set(
    [...ports].map((port) => pcbPorts.get(port)?.pcb_component_id),
  )) {
    if (!id) continue
    const component = components.get(id)
    if (component)
      outlines.push({
        points: routeOutline(component),
        stroke: color,
        strokeWidth: unit * 0.2,
        label,
      })
  }
  return outlines
}
