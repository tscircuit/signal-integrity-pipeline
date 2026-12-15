import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import {
  endpointPorts,
  type SimulationPcbDriverReceiverChannel,
  type SourcePortId,
} from "../board"
import { fail } from "./diagnostics"
import { selectedIbisModel } from "./selected-ibis-model"
import type { IbisModelOverrides } from "./signal-models-shared"

/** Collect model choices and prepare replacements for the matching IBIS records. */
export function ibisModelOverrides({
  db,
  driverReceiverChannels,
}: {
  db: CircuitJsonUtilObjects
  driverReceiverChannels: SimulationPcbDriverReceiverChannel[]
}): IbisModelOverrides {
  const modelNameBySourcePortId = new Map<SourcePortId, string>()
  for (const signal of driverReceiverChannels) {
    for (const endpoint of [signal.driver, ...signal.receivers]) {
      for (const [index, sourcePortId] of endpointPorts(endpoint).entries()) {
        const modelName = selectedIbisModel({ endpoint, index })
        if (modelName === undefined) continue
        const previous = modelNameBySourcePortId.get(sourcePortId)
        if (previous !== undefined && previous !== modelName) {
          fail(
            "ibis_model_choice",
            `Conflicting IBIS models for source port ${sourcePortId}: "${previous}" and "${modelName}".`,
            { subjects: [{ kind: "record", id: sourcePortId }] },
          )
        }
        modelNameBySourcePortId.set(sourcePortId, modelName)
      }
    }
  }
  const models: IbisModelOverrides = new Map()
  for (const record of db.simulation_ibis_model.list()) {
    const overrides = Object.entries(
      record.ibis_pin_name_to_source_port_id,
    ).flatMap(([pin, sourcePortId]) => {
      const modelName = modelNameBySourcePortId.get(sourcePortId)
      if (modelName === undefined) return []
      return [[pin, modelName] as const]
    })
    if (!overrides.length) continue
    models.set(record, {
      ...record,
      ibis_pin_name_to_model_name: {
        ...record.ibis_pin_name_to_model_name,
        ...Object.fromEntries(overrides),
      },
    })
  }
  return models
}
