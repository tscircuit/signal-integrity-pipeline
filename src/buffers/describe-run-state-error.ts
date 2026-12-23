import * as converter from "@tscircuit/ibis-to-spice"
import type { CircuitJson } from "../board"
import type { ModelRunDefinition } from "./types"

/** Minimal model fields needed to convert an IBIS component and describe its pins. */
export interface BufferModelDescriptor {
  pipelineId: string
  ibis_component_name: string
  source_component_id?: string
  ibis_pin_name_to_source_port_id?: Record<string, string>
}

/** Rewritten converter error and the resolved board port ID, when identified. */
export interface DescribedRunStateError {
  error: unknown
  port?: string
}

/** Inputs for rewriting a converter missing_run_state error with board pin names. */
interface RunStateErrorInput {
  error: unknown
  model: BufferModelDescriptor
  definition: ModelRunDefinition["definition"]
  sourceText: string
  circuitJson?: Readonly<CircuitJson>
}

/** Rewrite a converter missing_run_state error to name the component, physical pin and IBIS signal. */
export function describeRunStateError({
  error,
  model,
  definition,
  sourceText,
  circuitJson,
}: RunStateErrorInput): DescribedRunStateError {
  if (
    !(error instanceof converter.IbisError) ||
    error.code !== "missing_run_state"
  ) {
    return { error }
  }
  const pinMap = model.ibis_pin_name_to_source_port_id ?? definition.pinMap
  const entry = Object.entries(pinMap).find(([, portId]) =>
    error.message.startsWith(`${portId}: `),
  )
  if (!entry) return { error }
  const [ibisPin, portId] = entry
  const port = circuitJson
    ?.filter((element) => element.type === "source_port")
    .find((element) => element.source_port_id === portId)
  const componentId = model.source_component_id ?? port?.source_component_id
  const component = circuitJson
    ?.filter((element) => element.type === "source_component")
    .find((element) => element.source_component_id === componentId)
  const ibisSignal =
    converter.parseIbis(sourceText).components[model.ibis_component_name]?.pins[
      ibisPin
    ]?.signal
  const componentName =
    component?.name ?? componentId ?? model.ibis_component_name
  let pinName = port?.name ?? ibisPin
  if (
    ibisSignal &&
    port?.name === ibisSignal &&
    ibisPin !== ibisSignal &&
    port.port_hints?.includes(ibisPin)
  ) {
    pinName = ibisPin
  }
  let ibisLabel = ibisPin
  if (ibisSignal && ibisSignal !== ibisPin) {
    if (ibisPin === pinName) ibisLabel = ibisSignal
    else if (ibisSignal === pinName) ibisLabel = ibisPin
    else ibisLabel = `${ibisPin} ${ibisSignal}`
  }
  const detail = error.message.slice(portId.length + ": ".length)
  return {
    port: portId,
    error: new converter.IbisError(
      "missing_run_state",
      `${componentName}.${pinName} (IBIS ${ibisLabel}): ${detail} (${portId}); set ibisPinStates (e.g. { isOutput: false })`,
    ),
  }
}
