import { cju } from "@tscircuit/circuit-json-util"
import type { CircuitJson, SourcePortId } from "../board"
import type { InspectedPin } from "../buffers"
import { snapshot } from "../kernel"
import { fail } from "./diagnostics"
import { prunedIbisModel } from "./pruned-ibis-model"

/** Pruned circuit and inspected pins pointing to its updated model records. */
export interface PrunedIbisModels {
  circuit: CircuitJson
  pins: Map<SourcePortId, InspectedPin>
}

/** Keep only IBIS models and mapped ports needed by the retained pins. */
export function withUsedIbisModels({
  circuit,
  pins,
}: {
  circuit: CircuitJson
  pins: Map<SourcePortId, InspectedPin>
}): PrunedIbisModels {
  const db = cju([...circuit])
  const models = new Map<
    CircuitJson[number],
    InspectedPin["model"] | undefined
  >()
  for (const model of db.simulation_ibis_model.list()) {
    const used = [...pins.values()].filter((pin) => pin.model === model)
    if (used.length === 0) models.set(model, undefined)
    else models.set(model, snapshot(prunedIbisModel({ model, usedPins: used })))
  }
  return {
    circuit: circuit.flatMap((record): CircuitJson => {
      if (!models.has(record)) return [record]
      const model = models.get(record)
      if (model === undefined) return []
      return [model]
    }),
    pins: new Map(
      Array.from(pins, ([sourcePortId, pin]) => {
        const model = models.get(pin.model)
        if (!model)
          fail("channel_model", `${sourcePortId}: missing scoped IBIS model`, {
            subjects: [{ kind: "record", id: sourcePortId }],
          })
        return [sourcePortId, { ...pin, model }]
      }),
    ),
  }
}
