import * as converter from "@tscircuit/ibis-to-spice"
import type { CircuitJson } from "../board"
import { thinIbisSwitchingBreakpoints } from "./switching-breakpoints"
import type {
  CompiledIbisComponentsByPlan,
  ModelRunDefinition,
  ValidatedIbisSources,
} from "./types"

/** Minimal model fields needed to convert an IBIS component and describe its pins. */
interface BufferModelDescriptor {
  pipelineId: string
  ibis_component_name: string
  source_component_id?: string
  ibis_pin_name_to_source_port_id?: Record<string, string>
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
function describeRunStateError({
  error,
  model,
  definition,
  sourceText,
  circuitJson,
}: RunStateErrorInput): unknown {
  if (
    !(error instanceof Error) ||
    !("code" in error) ||
    error.code !== "missing_run_state"
  ) {
    return error
  }
  const pinMap = model.ibis_pin_name_to_source_port_id ?? definition.pinMap
  const entry = Object.entries(pinMap).find(([, portId]) =>
    error.message.startsWith(`${portId}: `),
  )
  if (!entry) return error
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
  return new converter.IbisError(
    "missing_run_state",
    `${componentName}.${pinName} (IBIS ${ibisLabel}): ${detail} (${portId}); set ibisPinStates (e.g. { isOutput: false })`,
  )
}

/**
 * Convert the IBIS components in plan order using their validated source bytes.
 */
export function compileBuffers<
  M extends BufferModelDescriptor,
  P extends { readonly models: readonly M[] },
>({
  validated,
  plans,
  define,
  ibisSwitchingCoefficientTolerance,
  circuitJson,
}: {
  validated: ValidatedIbisSources
  plans: readonly P[]
  ibisSwitchingCoefficientTolerance?: number
  circuitJson?: Readonly<CircuitJson>
  define: (input: { model: M; plan: P }) => ModelRunDefinition
}): CompiledIbisComponentsByPlan {
  return plans.map((plan) =>
    plan.models.map((model) => {
      const index = validated.models.findIndex(
        (selected) => selected.pipelineId === model.pipelineId,
      )
      const definition = define({ model, plan })
      const source = validated.sources[index]
      const input: ModelRunDefinition = {
        ...definition,
        definition: {
          ...definition.definition,
          source: {
            file: source.evidence.ibsFile,
            sha256: source.evidence.sourceSha256,
          },
        },
      }
      let result: ReturnType<typeof converter.convertIbisModelToSpice>
      try {
        result = converter.convertIbisModelToSpice(
          source.bytes,
          input.definition,
          input.run,
          {
            sourceLabel: source.evidence.ibisModelAsset.project_relative_path,
          },
        )
      } catch (error) {
        throw describeRunStateError({
          error,
          model,
          definition: input.definition,
          sourceText: source.text,
          circuitJson,
        })
      }
      return {
        ...result,
        source: thinIbisSwitchingBreakpoints({
          source: result.source,
          tolerance: ibisSwitchingCoefficientTolerance,
        }),
        name: model.ibis_component_name,
        pipelineId: model.pipelineId,
        input,
        sourceEvidence: validated.sources[index].evidence,
      }
    }),
  )
}
