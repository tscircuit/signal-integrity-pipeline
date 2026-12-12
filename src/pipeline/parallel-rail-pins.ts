import type { ConnectivityMap, SourcePortId } from "../board"
import type { InspectedPins } from "../buffers"
import { netKey } from "./net-key"

/** Extra package pins by the selected reference port on their board net. */
export type ParallelRailPins = Record<SourcePortId, string[]>

/** Package connections and explanations for omitted ambiguous branches. */
interface RailSelection {
  parallel: ParallelRailPins
  warnings: string[]
}

/** Join explicitly mapped like-named supply pins only when they share one selected reference and board net. */
export function parallelRailPins({
  pins,
  connectivity,
}: {
  pins: InspectedPins
  connectivity: ConnectivityMap
}): RailSelection {
  const warnings: string[] = []
  const result: ParallelRailPins = Object.create(null)
  const models = new Set([...pins.values()].map((pin) => pin.model))
  for (const model of models) {
    const used = [...pins.values()].filter((pin) => pin.model === model)
    const { component } = used[0]
    const references = new Set(
      used.flatMap((pin) => Object.values(pin.references)),
    )
    const mapped = Object.entries(model.ibis_pin_name_to_source_port_id)
    const selected = mapped.filter(([, port]) => references.has(port))
    for (const [ball, port] of mapped) {
      if (references.has(port)) continue
      const pin = component.pins[ball]
      if (!pin || !["POWER", "GND"].includes(pin.model.toUpperCase())) continue
      const net = netKey({ connectivity, id: port })
      const matches = selected.filter(([name, id]) => {
        const ref = component.pins[name]
        return (
          ref?.signal === pin.signal &&
          ref.model.toUpperCase() === pin.model.toUpperCase() &&
          netKey({ connectivity, id }) === net
        )
      })
      if (matches.length > 1) {
        const names = matches.map(([name]) => name).join(", ")
        warnings.push(
          `${model.ibis_component_name}: omitted package ball ${ball} (${pin.signal}) from parallel branches. Selected references ${names} share a board net but their die connection is ambiguous.`,
        )
      }
      if (matches.length !== 1) continue
      const id = matches[0][1]
      result[id] ??= []
      result[id].push(ball)
    }
  }
  return { parallel: result, warnings }
}
