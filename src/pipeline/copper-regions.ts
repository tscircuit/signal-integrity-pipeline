import {
  circlePolygon,
  cju,
  getPlatedHolePolygon,
  getSmtPadPolygon,
} from "@tscircuit/circuit-json-util"
import type { PcbComponent, PcbPlatedHole, PcbSmtPad } from "circuit-json"
import { pointKey } from "./point-key"
import type {
  CopperGroup,
  CopperRegion,
  CopperSelection,
  RegionCopper,
} from "./topology-copper-shared"

/** Use only pads linked to selected PCB ports and vias associated with selected nets or routes. */
export function copperRegions({
  circuit,
  ports,
  traces,
  selected,
  rails,
  traceIds,
}: CopperSelection): RegionCopper {
  const selectedPorts = new Map(ports.map((port) => [port.pcb_port_id, port]))
  const selectedTraces = new Set(traces.map((trace) => trace.pcb_trace_id))
  const db = cju([...circuit])
  const rotations = new Map<PcbComponent["pcb_component_id"], number>(
    db.pcb_component
      .list()
      .map((record) => [record.pcb_component_id, record.rotation]),
  )
  const regions: CopperRegion[] = []
  const groups: CopperGroup[] = []
  for (const record of circuit) {
    if (record.type === "pcb_via") {
      const { source_net_id, source_trace_id, pcb_trace_id } = record
      const onNet =
        source_net_id !== undefined &&
        selected.has(source_net_id) &&
        !rails.has(source_net_id)
      const onTrace =
        source_trace_id !== undefined && traceIds.has(source_trace_id)
      const onRoute =
        pcb_trace_id !== undefined && selectedTraces.has(pcb_trace_id)
      if (!onNet && !onTrace && !onRoute) continue
      const outline = circlePolygon(record, record.outer_diameter / 2)
      for (const layer of record.layers)
        regions.push({ layer, outline, key: record.pcb_via_id })
      continue
    }
    if (record.type !== "pcb_smtpad" && record.type !== "pcb_plated_hole")
      continue
    if (record.pcb_port_id === undefined) continue
    const port = selectedPorts.get(record.pcb_port_id)
    if (!port) continue
    if (record.type === "pcb_smtpad") {
      regions.push({
        layer: record.layer,
        outline: getSmtPadPolygon(record as PcbSmtPad),
        key: pointKey({ point: port, layer: record.layer }),
      })
      continue
    }
    let rotation: number | undefined
    if (record.pcb_component_id !== undefined)
      rotation = rotations.get(record.pcb_component_id)
    const outline = getPlatedHolePolygon(record as PcbPlatedHole, rotation)
    for (const layer of record.layers)
      regions.push({ layer, outline, key: record.pcb_plated_hole_id })
    groups.push([
      record.pcb_plated_hole_id,
      ...record.layers.map((layer) => pointKey({ point: port, layer })),
    ])
  }
  return { regions, groups }
}
