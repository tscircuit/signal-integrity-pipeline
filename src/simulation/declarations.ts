import { cju } from "@tscircuit/circuit-json-util"
import { subcircuitTree } from "../board"
import type { Control, Probe } from "../model"
import { componentScope } from "./component-scope"
import type { CircuitNodesInput } from "./connections/circuit-nodes-input"
import { collectPassiveModelContacts } from "./connections/collect-passive-model-contacts"
import { collectRequiredContacts } from "./connections/collect-required-contacts"
import { resolveRoutedNodes } from "./connections/resolve-routed-nodes"
import { fail } from "./diagnostics"
import { exactly } from "./exactly"
import { MILLISECONDS_PER_SECOND } from "./netlist/milliseconds-per-second"
import { validateRoutedContacts } from "./routed-contacts"
import { secondsFromMilliseconds } from "./seconds-from-milliseconds"
import { transmittedBits } from "./stimulus"
import type { Declarations } from "./types"

/** Relative slack for rounding when comparing the stimulus and experiment durations. */
const RELATIVE_DURATION_TOLERANCE = 1e-12

/**
 * Combines experiment timing and probes with the lowered IBIS run controls.
 * Every reference is checked here, before any solver runs.
 */
export function generalDeclarations({
  circuit,
  receiverPaths,
  traceContacts,
  modeling,
  controls,
}: CircuitNodesInput & {
  controls: Readonly<Record<string, Control>>
}): Declarations {
  const referencedTypes = [
    "simulation_experiment",
    "simulation_ibis_model",
    "simulation_voltage_probe",
    "source_port",
    "source_net",
    "source_component",
  ]
  // Validate identifiers before cju initializes its identifier counters.
  for (const type of referencedTypes) {
    const seen = new Set<string>()
    for (const record of circuit.filter((record) => record.type === type)) {
      const id: unknown = Reflect.get(record, `${type}_id`)
      if (typeof id !== "string" || !id)
        fail("simulation_reference", `${type}: nonempty identifier required`)
      if (seen.has(id))
        fail("simulation_reference", `Duplicate ${type} identifier ${id}`)
      seen.add(id)
    }
  }
  const db = cju([...circuit])
  const errors = db.source_invalid_component_property_error
    .list()
    .filter((e) =>
      [
        "ibisModel",
        "ibisPinStates",
        "probeRef",
        "simulationRef",
        "sourcePinRef",
        "bitDuration",
        "transmittedData",
      ].includes(e.property_name),
    )
  if (errors.length)
    fail("native_declaration", errors.map((e) => e.message).join("; "))
  const models = db.simulation_ibis_model.list().map((model, i) => ({
    ...model,
    pipelineId: model.simulation_ibis_model_id ?? `model-${i}`,
  }))
  if (!models.length)
    fail("ibis_model", "At least one serialized native IBIS model required")
  const { nodes, traceContacts: resolvedTraceContacts } = resolveRoutedNodes({
    circuit,
    receiverPaths,
    traceContacts,
    modeling,
  })
  const endpoints = collectRequiredContacts({
    receiverPaths,
    traceContacts: resolvedTraceContacts,
  })
  const passiveContacts = collectPassiveModelContacts({ db, modeling })
  const ports = new Map(db.source_port.list().map((e) => [e.source_port_id, e]))
  const sourceNets = new Set(
    db.source_net.list().map((net) => net.source_net_id),
  )
  const groups = new Map(
    db.source_group.list().map((e) => [e.source_group_id, e]),
  )
  const components = db.source_component.list()
  const subcircuits = subcircuitTree(circuit)
  for (const model of models) {
    const sourceComponent = exactly({
      items: components.filter(
        (e) => e.source_component_id === model.source_component_id,
      ),
      label: `${model.pipelineId} component`,
    })
    for (const refs of Object.values(
      model.ibis_pin_name_to_reference_source_port_ids ?? {},
    ))
      for (const id of Object.values(refs))
        if (
          id !== undefined &&
          (!ports.has(id) ||
            ports.get(id)?.source_component_id !==
              sourceComponent.source_component_id)
        )
          fail(
            "ibis_mapping",
            `${sourceComponent.name}: reference port points outside its chip`,
          )
    for (const id of Object.values(model.ibis_pin_name_to_source_port_id ?? {}))
      if (
        !ports.has(id) ||
        ports.get(id)?.source_component_id !==
          sourceComponent.source_component_id
      )
        fail(
          "ibis_mapping",
          `${sourceComponent.name}: physical pin mapping points outside its chip`,
        )
  }
  const declaredExperiments = db.simulation_experiment.list()
  const experiments = declaredExperiments.filter(
    (experiment) => experiment.spice_engine === "pcb_spice",
  )
  if (!experiments.length)
    fail(
      "simulation_experiment",
      "A transient experiment with spiceEngine=pcb_spice is required",
    )
  const pcbExperimentIds = new Set(
    experiments.map((experiment) => experiment.simulation_experiment_id),
  )
  if (
    experiments.some(
      (experiment) => experiment.experiment_type !== "spice_transient_analysis",
    ) ||
    db.simulation_parameter_sweep
      .list()
      .some((record) => pcbExperimentIds.has(record.simulation_experiment_id))
  )
    fail(
      "simulation_capability",
      "This PCB backend supports unswept transient experiments only",
    )
  const ids = new Set<string>()
  const resolved: Declarations["experiments"] = experiments.map(
    (experiment): Declarations["experiments"][number] => {
      const id = experiment.simulation_experiment_id
      if (!id || ids.has(id))
        fail("simulation_experiment", "Experiment IDs must be unique")
      ids.add(id)
      const scopes = new Set(
        models.map((model) =>
          componentScope({ id: model.source_component_id, components, groups }),
        ),
      )
      let scope: string | null | undefined =
        experiment.subcircuit_id ?? undefined
      if (scope === undefined && scopes.size === 1) scope = [...scopes][0]
      if (scope === undefined)
        fail(
          "simulation_scope",
          `${experiment.name}: multiple modeled subcircuits require an explicit experiment scope`,
        )
      const scopedModels = models.filter((model) => {
        const inner = componentScope({
          id: model.source_component_id,
          components,
          groups,
        })
        return subcircuits.within({ inner, outer: scope })
      })
      if (!scopedModels.length)
        fail(
          "simulation_scope",
          `${experiment.name}: no models in its explicit subcircuit scope`,
        )
      for (const [endpoint, label] of endpoints) {
        const port = ports.get(endpoint)
        if (!port)
          fail("ibis_mapping", `${label}: missing channel endpoint ${endpoint}`)
        const inner = componentScope({
          id: port.source_component_id,
          components,
          groups,
        })
        if (!subcircuits.within({ inner, outer: scope })) {
          const advice = "separate channel configurations are required"
          const detail = `this explicit PCB channel belongs to another scope; ${advice}`
          fail("simulation_scope", `${experiment.name}: ${detail}`)
        }
      }
      const durationSeconds = secondsFromMilliseconds({
        value: experiment.end_time_ms,
        label: `${id} end_time_ms`,
        positive: true,
      })
      const startTimeSeconds = secondsFromMilliseconds({
        value: experiment.start_time_ms ?? 0,
        label: `${id} start_time_ms`,
      })
      const maxStepSeconds = secondsFromMilliseconds({
        value: experiment.time_per_step,
        label: `${id} time_per_step`,
        positive: true,
      })
      if (
        startTimeSeconds >= durationSeconds ||
        maxStepSeconds >= durationSeconds - startTimeSeconds
      )
        fail(
          "simulation_timing",
          `${experiment.name}: recording must have positive duration and a smaller maximum timestep`,
        )
      let runControls: Control = { states: [], stimuli: [] }
      if (Object.hasOwn(controls, id)) runControls = controls[id]
      const { states, stimuli: controlsForRun } = runControls
      const stimuli = controlsForRun.map((stimulus) => ({
        ...stimulus,
        transmission_pattern: {
          ...stimulus.transmission_pattern,
          bits: transmittedBits({ value: stimulus.transmission_pattern?.bits }),
        },
      }))
      const stateIds = new Set<string>()
      const stimulusIds = new Set<string>()
      for (const state of states) {
        if (stateIds.has(state.source_port_id))
          fail(
            "ibis_state",
            `${experiment.name}: duplicate run state for ${state.source_port_id}`,
          )
        stateIds.add(state.source_port_id)
        const hasOutputFlag = typeof state.is_output === "boolean"
        let validEnableFlag: boolean
        if (state.is_output) {
          validEnableFlag = typeof state.is_output_enabled === "boolean"
        } else {
          validEnableFlag = state.is_output_enabled === undefined
        }
        if (!hasOutputFlag || !validEnableFlag) {
          fail(
            "ibis_state",
            `${experiment.name}: explicit compatible input/output enable state required`,
          )
        }
        const attachments = scopedModels.filter((model) =>
          Object.values(model.ibis_pin_name_to_source_port_id).includes(
            state.source_port_id,
          ),
        )
        if (attachments.length !== 1)
          fail(
            "ibis_state",
            `${experiment.name}: run state must select exactly one modeled pin`,
          )
      }
      validateRoutedContacts({
        db,
        experimentName: experiment.name,
        requiredContactsBySourcePortId: endpoints,
        scopedModels,
        runStateSourcePortIds: stateIds,
        passiveModelSourcePortIds: passiveContacts,
      })
      for (const stimulus of stimuli) {
        if (stimulusIds.has(stimulus.source_port_id))
          fail(
            "stimulus_duplicate",
            `${experiment.name}: multiple stimuli drive the same physical output`,
          )
        stimulusIds.add(stimulus.source_port_id)
        const state = states.find(
          (s) => s.source_port_id === stimulus.source_port_id,
        )
        if (state?.is_output !== true || state.is_output_enabled !== true)
          fail(
            "stimulus_state",
            `${stimulus.name}: stimulus requires an enabled IBIS output in this experiment`,
          )
        secondsFromMilliseconds({
          value: stimulus.bit_duration_ms,
          label: `${stimulus.name} bit_duration_ms`,
          positive: true,
        })
        secondsFromMilliseconds({
          value: stimulus.start_time_ms,
          label: `${stimulus.name} start_time_ms`,
        })
        const hasBinaryInitialState = [0, 1].includes(stimulus.initial_state)
        const hasValidInversion =
          stimulus.inverted === undefined ||
          typeof stimulus.inverted === "boolean"
        const pattern = stimulus.transmission_pattern
        const hasValidBitPattern =
          pattern?.transmission_type === "bits" &&
          typeof pattern.repeat === "boolean"
        if (
          !hasBinaryInitialState ||
          !hasValidInversion ||
          !hasValidBitPattern
        ) {
          const requirements =
            "explicit binary bits, inversion/repeat booleans and initial state required"
          fail("stimulus_pattern", `${stimulus.name}: ${requirements}`)
        }
        if (stimulus.start_time_ms / MILLISECONDS_PER_SECOND >= durationSeconds)
          fail(
            "stimulus_coverage",
            `${stimulus.name}: stimulus starts after the experiment ends`,
          )
        if (pattern.repeat) continue
        const patternDurationMs = pattern.bits.length * stimulus.bit_duration_ms
        const endSeconds =
          (stimulus.start_time_ms + patternDurationMs) / MILLISECONDS_PER_SECOND
        const durationToleranceSeconds =
          RELATIVE_DURATION_TOLERANCE * durationSeconds
        if (endSeconds < durationSeconds - durationToleranceSeconds) {
          fail(
            "stimulus_coverage",
            `${stimulus.name}: nonrepeating bits do not cover the complete run`,
          )
        }
      }
      for (const state of states) {
        if (
          state.is_output &&
          state.is_output_enabled &&
          !stimulusIds.has(state.source_port_id)
        ) {
          fail(
            "stimulus_missing",
            `${experiment.name}: enabled output requires one explicit digital stimulus`,
          )
        }
      }
      const probes = db.simulation_voltage_probe
        .list()
        .filter((e) =>
          subcircuits.within({ inner: e.subcircuit_id, outer: scope }),
        )
        .map((probe, i): Probe => {
          const signal =
            probe.signal_input_source_port_id ??
            probe.signal_input_source_net_id
          const reference =
            probe.reference_input_source_port_id ??
            probe.reference_input_source_net_id
          if (!signal)
            fail("probe_reference", `${probe.name}: signal port/net required`)
          for (const source of [signal, reference]) {
            if (source && !ports.has(source) && !sourceNets.has(source))
              fail(
                "probe_reference",
                `${probe.name}: unknown signal/reference source`,
              )
          }
          const signalNode = nodes.node(signal)
          let referenceNode = "0"
          if (reference) referenceNode = nodes.node(reference)
          if (signalNode === referenceNode)
            fail(
              "probe_reference",
              `${probe.name}: signal and reference resolve to the same circuit node`,
            )
          return {
            simulationVoltageProbeId: probe.simulation_voltage_probe_id,
            name: probe.name ?? probe.simulation_voltage_probe_id,
            column: i + 1,
            signalSourceId: signal,
            referenceSourceId: reference ?? null,
            signalNode,
            referenceNode,
          }
        })
      if (!probes.length)
        fail(
          "simulation_probe",
          `${experiment.name}: at least one voltage probe required`,
        )

      return {
        id,
        durationSeconds,
        startTimeSeconds,
        maxStepSeconds,
        states: states.map((state) => ({ ...state })),
        stimuli,
        probes,
        models: scopedModels,
      }
    },
  )
  const usedModelIds = new Set(
    resolved.flatMap(({ models }) =>
      models.map(({ pipelineId }) => pipelineId),
    ),
  )
  return {
    models: models.filter((model) => usedModelIds.has(model.pipelineId)),
    nodes,
    experiments: resolved,
    ports,
  }
}
