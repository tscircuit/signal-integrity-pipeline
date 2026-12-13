import type {
  IbisModelDefinition,
  IbisReferencePorts,
  IbisRunConfig,
} from "@tscircuit/ibis-to-spice"
import type { ModelRunDefinition } from "../../buffers"
import type { Modeling } from "../../model"
import { fail } from "../diagnostics"
import type { Declarations, PipelineIbisModel } from "../types"
import { MILLISECONDS_PER_SECOND } from "./milliseconds-per-second"

/**
 * Builds the converter input for one model in one experiment: its source, pin map, references, corner,
 * and the run's pin states and stimuli. Dictionaries have no prototype so any port name is safe as a key.
 */
export function modelRunDefinition({
  model,
  packageRails,
  parallelRailPins,
  dieRailVoltages,
  corner = "typical",
  plan,
}: {
  packageRails?: boolean
  parallelRailPins?: Modeling["parallelRailPins"]
  dieRailVoltages?: Modeling["dieRailVoltages"]
  corner?: IbisModelDefinition["corner"]
  model: PipelineIbisModel
  plan: Pick<
    Declarations["experiments"][number],
    "durationSeconds" | "states" | "stimuli"
  >
}): ModelRunDefinition {
  const pinMap = { ...model.ibis_pin_name_to_source_port_id }
  if (packageRails && parallelRailPins) {
    for (const port of Object.values(pinMap)) {
      for (const ball of parallelRailPins[port] ?? []) pinMap[ball] = port
    }
  }
  const selected = new Set(Object.values(pinMap))
  const pinStates: IbisRunConfig["pinStates"] = Object.create(null)
  const stimuli: IbisRunConfig["stimuli"] = Object.create(null)
  for (const state of plan.states) {
    if (!selected.has(state.source_port_id)) continue
    if (!state.is_output) {
      pinStates[state.source_port_id] = { mode: "input" }
      continue
    }
    if (typeof state.is_output_enabled !== "boolean")
      fail(
        "ibis_state",
        `${state.source_port_id}: explicit output enable state required`,
      )
    pinStates[state.source_port_id] = {
      mode: "output",
      enabled: state.is_output_enabled,
    }
  }
  for (const stimulus of plan.stimuli) {
    if (!selected.has(stimulus.source_port_id)) continue
    stimuli[stimulus.source_port_id] = {
      unitInterval: stimulus.bit_duration_ms,
      startTime: stimulus.start_time_ms,
      initialState: stimulus.initial_state,
      inverted: stimulus.inverted ?? false,
      pattern: {
        type: "bits",
        bits: stimulus.transmission_pattern.bits,
        repeat: stimulus.transmission_pattern.repeat,
      },
    }
  }
  const pinReferenceEntries = Object.entries(
    model.ibis_pin_name_to_reference_source_port_ids ?? {},
  )
  const selectedReferences = pinReferenceEntries.filter(
    ([pin]) => pin in pinMap,
  )
  const references: Record<string, IbisReferencePorts> = Object.fromEntries(
    selectedReferences.map(([pin, refs]) => {
      const ports: IbisReferencePorts = {
        pullup: refs.pullup_reference_source_port_id,
        pulldown: refs.pulldown_reference_source_port_id,
        powerClamp: refs.power_clamp_reference_source_port_id,
        groundClamp: refs.ground_clamp_reference_source_port_id,
      }
      if (refs.external_reference_source_port_id)
        ports.external = refs.external_reference_source_port_id
      return [pin, ports]
    }),
  )
  const packagePolicy: IbisModelDefinition["packagePolicy"] = "vendor"
  let modelSelections: IbisModelDefinition["modelSelections"]
  if (model.ibis_pin_name_to_model_name) {
    const selectedModels = Object.entries(
      model.ibis_pin_name_to_model_name,
    ).filter(([pin]) => pin in pinMap)
    modelSelections = Object.fromEntries(selectedModels)
  }
  const definition: IbisModelDefinition = {
    source: { file: model.ibis_model_asset.project_relative_path },
    component: model.ibis_component_name,
    pinMap,
    modelSelections,
    references,
    corner,
    packagePolicy,
  }
  if (packageRails) definition.packageDieRails = "package"
  const modelPorts = new Set<string>(Object.values(pinMap))
  for (const ports of Object.values(references)) {
    for (const port of Object.values(ports)) {
      if (port !== undefined) modelPorts.add(port)
    }
  }
  const railVoltages: Record<string, number> = Object.create(null)
  for (const [port, volts] of Object.entries(dieRailVoltages ?? {})) {
    if (modelPorts.has(port)) railVoltages[port] = volts
  }
  if (Object.keys(railVoltages).length)
    definition.dieRailVoltages = railVoltages
  return {
    definition,
    run: {
      duration: plan.durationSeconds * MILLISECONDS_PER_SECOND,
      pinStates,
      stimuli,
    },
  }
}
