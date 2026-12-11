import type { SourcePortId } from "../../board"
import type { IbisSources } from "../../buffers"
import { sha256 } from "../../kernel"
import type { Netlist } from "../../model"
import { modelThreshold } from "./model-threshold"
import { thresholdModel } from "./threshold-model"

/** The receivers' input thresholds (IBIS Vinl and Vinh), drawn as the band a signal must cross cleanly. */
export interface ReceiverThreshold {
  low: number
  high: number
}

/**
 * Vinl/Vinh of the bound single-ended receiver models, widened across receivers; none for differential
 * receivers or models without them.
 */
export function receiverThreshold({
  ibisSources,
  models,
  receivers,
}: {
  ibisSources: IbisSources
  models: Netlist["models"]
  receivers: ReadonlySet<SourcePortId>
}): ReceiverThreshold | undefined {
  const texts = Object.values(ibisSources).map((bytes) => {
    if (typeof bytes === "string") return bytes
    return new TextDecoder().decode(bytes)
  })
  const found: ReceiverThreshold[] = []
  for (const model of models) {
    const text = texts.find(
      (candidate) => sha256(candidate) === model.metadata.sourceSha256,
    )
    for (const pin of model.metadata.pins) {
      if (!receivers.has(pin.port)) continue
      if (pin.modelType.toLowerCase().includes("diff")) return undefined
      if (text === undefined) continue
      const section = thresholdModel({ text, model: pin.model })
      const low = modelThreshold({ section, name: "Vinl" })
      const high = modelThreshold({ section, name: "Vinh" })
      if (low !== undefined && high !== undefined) found.push({ low, high })
    }
  }
  if (!found.length) return undefined
  return {
    low: Math.min(...found.map((entry) => entry.low)),
    high: Math.max(...found.map((entry) => entry.high)),
  }
}
