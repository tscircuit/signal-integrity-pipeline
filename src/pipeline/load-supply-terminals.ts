import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { SourceNetId, SourcePortId } from "../board"
import { passiveTerminals } from "./passive-terminals"

/**
 * Ports of the passive loads on the retained signal copper. A load's far terminal may sit on a
 * supply that the signal reaches only through the load, such as a termination voltage.
 */
export function loadSupplyTerminals({
  db,
  retained,
  rails,
}: {
  db: CircuitJsonUtilObjects
  retained: ReadonlySet<SourcePortId | SourceNetId>
  rails: ReadonlySet<SourcePortId | SourceNetId>
}): SourcePortId[] {
  return db.source_component.list().flatMap((component) => {
    const terminals = passiveTerminals({ db, component })
    if (terminals.some((port) => retained.has(port) && !rails.has(port)))
      return terminals
    return []
  })
}
