import { cju } from "@tscircuit/circuit-json-util"
import type { CircuitJson, SourcePortId } from "../board"
import { referenceVoltages } from "../buffers"
import type { Modeling } from "../model"
import { voltageSourceTerminals } from "../simulation"
import { declaredDieRailVoltages } from "./declared-die-rail-voltages"
import { declaredRailVoltages } from "./declared-rail-voltages"
import { fail } from "./diagnostics"
import { disagreeingReferenceMessage } from "./disagreeing-reference-message"
import { netKey } from "./net-key"
import { retainedVoltageSources } from "./retained-voltage-sources"
import type { ChannelSimulationSupplyOptions } from "./supplies-shared"

/** Allowed difference between IBIS voltages on one reference net. */
const REFERENCE_VOLTAGE_TOLERANCE_V = 1e-8

interface ReferenceBias {
  port: SourcePortId
  voltage: number
}

/** Circuit with its retained sources and any inferred supplies. */
interface ChannelSimulationSupplies {
  dcRailSourceIds: string[]
  dieRailVoltages: Record<SourcePortId, number>
  warnings: string[]
  circuit: CircuitJson
  supplies: NonNullable<Modeling["supplies"]>
}

/** Retain declared sources and infer a nominal supply only for an unpowered IBIS rail. */
export function withChannelSimulationSupplies(
  options: ChannelSimulationSupplyOptions,
): ChannelSimulationSupplies {
  const { circuit, connectivity, pins, reference } = options
  const db = cju([...circuit])
  const voltageSources = db.simulation_voltage_source.list()
  const { sources, sourceNets } = retainedVoltageSources({
    ...options,
    voltageSources,
  })
  const railVoltages = declaredRailVoltages({
    sources,
    connectivity,
    reference,
  })
  const disagreeingNets = new Set<string>()
  const supplies: ChannelSimulationSupplies["supplies"][number][] = []
  const ground = netKey({ connectivity, id: reference })
  const netVoltages = new Map<string, ReferenceBias>()
  const externalPorts = new Set<SourcePortId>()
  for (const pin of pins.values()) {
    const voltages = referenceVoltages(pin)
    const ports = pin.references
    if (ports.external) externalPorts.add(ports.external)
    const roles = Object.keys(voltages) as Array<keyof typeof voltages>
    for (const role of roles) {
      const voltage = voltages[role]
      const port = ports[role]
      if (!Number.isFinite(voltage))
        fail(
          "supply_reference",
          `${pin.port}: invalid ${pin.corner} ${role} reference voltage.`,
          {
            subjects: [
              { kind: "record", id: pin.port },
              { kind: "record", id: port },
            ],
          },
        )
      const key = netKey({ connectivity, id: port })
      const previous = netVoltages.get(key)
      if (
        previous &&
        Math.abs(previous.voltage - voltage) > REFERENCE_VOLTAGE_TOLERANCE_V
      ) {
        // A declared source sets the net; the models' voltages for it are unused.
        if (railVoltages[key] !== undefined) {
          disagreeingNets.add(key)
          continue
        }
        fail(
          "supply_reference",
          disagreeingReferenceMessage({
            db,
            connectivity,
            first: previous,
            second: { port, voltage },
            corner: pin.corner,
          }),
          {
            subjects: [
              { kind: "record", id: pin.port },
              { kind: "record", id: port },
              { kind: "record", id: previous.port },
            ],
          },
        )
      }
      if (!previous) netVoltages.set(key, { port, voltage })
    }
  }
  for (const port of externalPorts) {
    const key = netKey({ connectivity, id: port })
    if (key === ground || netVoltages.has(key) || sourceNets.has(key)) continue
    fail(
      "supply_missing",
      `${port}: external IBIS reference has no declared or nominal bias.`,
      { subjects: [{ kind: "record", id: port }] },
    )
  }
  for (const [key, { port, voltage }] of netVoltages) {
    if (key === ground && Math.abs(voltage) > REFERENCE_VOLTAGE_TOLERANCE_V) {
      fail(
        "supply_short",
        `${port}: nonzero IBIS reference shares the channel ground.`,
        {
          subjects: [
            { kind: "record", id: port },
            { kind: "record", id: reference },
          ],
        },
      )
    }
    if (key === ground) continue
    if (sourceNets.has(key)) continue
    supplies.push({
      positive: { sourcePortId: port },
      negative: { sourcePortId: reference },
      voltageV: voltage,
    })
  }
  const dcRailSourceIds: string[] = []
  const warnings: string[] = []
  for (const source of sources) {
    const [pos, neg] = voltageSourceTerminals(source)
    if (!pos || !neg) continue
    const highKey = netKey({ connectivity, id: pos })
    const high = netVoltages.get(highKey)
    const low = netVoltages.get(netKey({ connectivity, id: neg }))
    if (!high || !low || source.voltage === undefined) continue
    const expected = high.voltage - low.voltage
    if (expected > 0 && (source.is_dc_source || !source.wave_shape))
      dcRailSourceIds.push(source.simulation_voltage_source_id)
    // The source sets a net its models disagree on; no one IBIS value exists.
    if (disagreeingNets.has(highKey)) continue
    if (Math.abs(source.voltage - expected) > REFERENCE_VOLTAGE_TOLERANCE_V)
      warnings.push(
        `${source.simulation_voltage_source_id}: explicit ${source.voltage} V differs from IBIS reference ${expected} V. The source sets the die rails; switching coefficients retain corner bias.`,
      )
  }
  const discardedSources = new Set<CircuitJson[number]>(
    voltageSources.filter((source) => !sources.has(source)),
  )
  return {
    dcRailSourceIds,
    dieRailVoltages: declaredDieRailVoltages({
      railVoltages,
      pins,
      connectivity,
    }),
    warnings,
    circuit: circuit.filter((record) => !discardedSources.has(record)),
    supplies,
  }
}
