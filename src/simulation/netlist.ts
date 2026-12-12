import { cju } from "@tscircuit/circuit-json-util"
import { type CircuitJson, selectPort } from "../board"
import type { Modeling } from "../model"
import { dcSpiceTerminals } from "./dc-spice-terminals"
import { fail } from "./diagnostics"
import { hasUnsupportedPlacedSpice } from "./has-unsupported-placed-spice"
import { isZeroOhmResistor } from "./netlist/is-zero-ohm-resistor"
import { namespaceSpice } from "./netlist/namespace-spice"
import { passiveSelectionComponents } from "./netlist/passive-selection-components"
import { placedSubcircuitPins } from "./netlist/placed-subcircuit-pins"
import { supplyFeed } from "./netlist/supply-feed"
import { voltageSourceTerminals } from "./netlist/voltage-source-terminals"
import type { SpiceTerminalPair } from "./netlist-shared"
import type { CircuitNodes, ElectricalSources } from "./types"
import { value } from "./value"
import { voltageSourceExpression } from "./voltage-source-expression"

/**
 * Turns physical voltage sources, declared supplies and selected passives into SPICE lines.
 * Fails when a source is shorted, floating or unsupported, because this backend never invents rails.
 */
export function electricalSources({
  circuit,
  modeling,
  nodes,
}: {
  circuit: CircuitJson
  modeling: Modeling
  nodes: CircuitNodes
}): ElectricalSources {
  const sources: string[] = []
  const passives: string[] = []
  const activeNodes = new Set(["0"])
  const dcConnections: SpiceTerminalPair[] = []
  const sourceBindings: ElectricalSources["sourceBindings"] = []
  const db = cju([...circuit])
  const sourcePorts = db.source_port.list()
  const sourceComponents = db.source_component.list()
  for (const [i, source] of db.simulation_voltage_source.list().entries()) {
    const [positive, negative] = voltageSourceTerminals(source)
    if (!positive || !negative)
      return fail(
        "supply_reference",
        "Voltage sources require explicit positive and negative source port/net terminals",
      )
    const pos = nodes.node(positive)
    const neg = nodes.node(negative)
    if (pos === neg)
      fail("supply_short", "Voltage source terminals resolve to the same node")
    const expression = voltageSourceExpression(source)
    let feed: Modeling["supplyImpedance"]
    if (modeling.dcRailSourceIds?.includes(source.simulation_voltage_source_id))
      feed = modeling.supplyImpedance
    activeNodes.add(pos).add(neg)
    sources.push(
      ...supplyFeed({
        tag: `PHYSICAL${i}`,
        pos,
        neg,
        expression,
        feed,
      }),
    )
    const port = sourcePorts.find((e) => e.source_port_id === positive)
    const component = sourceComponents.find(
      (e) => e.source_component_id === port?.source_component_id,
    )
    sourceBindings.push({
      hasFeed: !!feed,
      name: component?.name ?? source.simulation_voltage_source_id,
      positive,
      negative,
      positiveNode: pos,
      negativeNode: neg,
    })
    dcConnections.push([pos, neg])
  }
  for (const [i, source] of (modeling.supplies ?? []).entries()) {
    const positive = selectPort({
      circuit,
      selector: source.positive,
    }).source_port_id
    const negative = selectPort({
      circuit,
      selector: source.negative,
    }).source_port_id
    const pos = nodes.node(positive)
    const neg = nodes.node(negative)
    if (pos === neg)
      fail("supply_short", "Explicit supply terminals resolve to the same node")
    activeNodes.add(pos).add(neg)
    sources.push(
      ...supplyFeed({
        tag: `DECLARED${i}`,
        pos,
        neg,
        expression: String(
          value({ input: source.voltageV, label: "declared supply" }),
        ),
        feed: modeling.supplyImpedance,
      }),
    )
    sourceBindings.push({
      hasFeed: !!modeling.supplyImpedance,
      name: `modeling.supplies[${i}]`,
      positive,
      negative,
      positiveNode: pos,
      negativeNode: neg,
    })
    dcConnections.push([pos, neg])
  }
  for (const [i, selection] of (modeling.passiveComponents ?? []).entries()) {
    const components = passiveSelectionComponents({
      components: sourceComponents,
      selection,
    })
    if (components.length !== 1)
      fail(
        "passive_reference",
        "Selected passive component is missing or ambiguous",
      )
    const component = components[0]
    const ports = sourcePorts
      .filter(
        (port) => port.source_component_id === component.source_component_id,
      )
      .sort((a, b) => Number(a.pin_number) - Number(b.pin_number))
    const placed = db.simulation_spice_subcircuit.list({
      source_component_id: component.source_component_id,
    })
    if (placed.length) {
      if (placed.length !== 1)
        fail(
          "passive_capability",
          `${component.name}: placed SPICE model is ambiguous`,
        )
      const model = placed[0]
      const pins = placedSubcircuitPins(model.subcircuit_source)
      if (!pins || hasUnsupportedPlacedSpice(model.subcircuit_source)) {
        fail(
          "passive_capability",
          `${component.name}: placed SPICE model is unsupported; it cannot be discarded.`,
        )
      }
      if (pins.some((pin) => !model.spice_pin_to_source_port_map[pin])) {
        fail(
          "passive_capability",
          `${component.name}: placed SPICE model has unmapped terminals`,
        )
      }
      const namespaced = namespaceSpice({
        source: model.subcircuit_source,
        prefix: `PLACED${i}`,
      })
      const nodesForPins = pins.map((pin) =>
        nodes.node(model.spice_pin_to_source_port_map[pin]),
      )
      for (const node of nodesForPins) activeNodes.add(node)
      passives.push(
        namespaced.source,
        `XPHYSICAL${i} ${nodesForPins.join(" ")} ${namespaced.wrapper}`,
      )
      // Supported passive resistor/inductor edges determine the DC rail connectivity.
      for (const line of model.subcircuit_source
        .replaceAll("\r\n", "\n")
        .split("\n")) {
        const terminals = dcSpiceTerminals(line)
        if (!terminals) continue
        const [a, b] = terminals.map((pin) => pins.indexOf(pin))
        if (a >= 0 && b >= 0)
          dcConnections.push([nodesForPins[a], nodesForPins[b]])
      }
      continue
    }
    if (ports.length !== 2)
      fail(
        "passive_capability",
        `${component.name}: expected two physical ports`,
      )
    if (isZeroOhmResistor(component)) continue
    const pos = nodes.node(ports[0].source_port_id)
    const neg = nodes.node(ports[1].source_port_id)
    let kind: "R" | "C" | "L"
    let amount: unknown
    let quantity: string
    switch (component.ftype) {
      case "simple_resistor":
        kind = "R"
        amount = component.resistance
        quantity = "resistance"
        break
      case "simple_capacitor":
        kind = "C"
        amount = component.capacitance
        quantity = "capacitance"
        break
      case "simple_inductor":
        kind = "L"
        amount = component.inductance
        quantity = "inductance"
        break
      default:
        return fail(
          "passive_capability",
          `${component.name}: only explicit resistor/capacitor/inductor models supported`,
        )
    }
    activeNodes.add(pos).add(neg)
    const componentValue = value({
      input: amount,
      label: `${component.name} ${quantity}`,
      positive: true,
    })
    passives.push(`${kind}PHYSICAL${i} ${pos} ${neg} ${componentValue}`)
    if (kind !== "C") dcConnections.push([pos, neg])
  }
  if (!sources.length)
    fail(
      "supply_missing",
      "Declare physical voltage sources or explicit source-port supplies; this backend never invents VDD",
    )
  const grounded = new Set(["0"])
  let changed = true
  while (changed) {
    changed = false
    for (const [a, b] of dcConnections) {
      if (!grounded.has(a) && !grounded.has(b)) continue
      for (const node of [a, b]) {
        if (grounded.has(node)) continue
        grounded.add(node)
        changed = true
      }
    }
  }
  for (const source of sourceBindings) {
    if (grounded.has(source.positiveNode) && grounded.has(source.negativeNode))
      continue
    const reason =
      "ideal voltage source has no explicit DC connection to channelReference"
    const instruction =
      "wire its physical terminals to the modeled supply/reference ports"
    fail("floating_source", `${source.name}: ${reason}; ${instruction}`)
  }
  return {
    lines: [...sources, ...passives],
    activeNodes,
    grounded,
    sourceBindings,
    scope: {
      voltageSources: sourceBindings.length,
      passiveComponents: passives.length,
      unselectedBoardComponents:
        "Excluded from this explicitly selected channel experiment",
    },
  }
}
