import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { PcbTraceId, SourcePortId, SourceTraceId } from "./ids"
import { routeHue } from "./route-visual/route-hue"
import { routeSourceNets } from "./route-visual/route-source-nets"
import type {
  RouteChannelPorts,
  RouteNet,
  RouteNetGroup,
  RouteNetStyles,
  SignalName,
} from "./route-visual-view-shared"
import { endpointPorts } from "./signals"

/** Resolve selected source traces to net styles, pairing differential legs by signal. */
export function routeViewNets({
  db,
  traces,
}: {
  db: CircuitJsonUtilObjects
  traces: ReadonlySet<PcbTraceId>
}): RouteNetStyles {
  const nets = routeSourceNets({ db, traces })
  const channels = new Map<SignalName, RouteChannelPorts>()
  for (const signal of db.simulation_pcb_driver_receiver_channel.list()) {
    const legs = endpointPorts(signal.driver)
    channels.set(signal.name, {
      ends: [...legs, ...signal.receivers.flatMap(endpointPorts)],
      legs,
      unitIntervalSeconds: 1 / signal.bit_rate_bps,
    })
  }
  const units: RouteNetGroup[] = []
  for (const net of nets) {
    if (units.some((unit) => unit.nets.includes(net))) continue
    const [name, channel] =
      [...channels].find(([, entry]) =>
        entry.ends.some((port) => net.ids.has(port)),
      ) ?? []
    const unit = {
      nets: [net],
      name,
      unitIntervalSeconds: channel?.unitIntervalSeconds,
    }
    if (channel?.legs.length === 2) {
      const [positive, negative] = channel.legs.map((port) =>
        nets.find((entry) => entry.ids.has(port)),
      )
      if (positive && negative && positive !== negative)
        unit.nets = [positive, negative]
    }
    units.push(unit)
  }
  const sources = new Map<SourceTraceId, RouteNet>()
  const ports = new Map<SourcePortId, RouteNet>()
  const sourcePorts = new Set(
    db.source_port.list().map((port) => port.source_port_id),
  )
  for (const [i, unit] of units.entries())
    for (const [leg, net] of unit.nets.entries()) {
      const hue = 195 + (i * 360) / units.length
      const differential = unit.nets.length > 1
      let lightness = 62
      if (differential) lightness = [74, 48][leg]
      const port = [...net.ids].find((id) => sourcePorts.has(id))
      let label = port ?? net.sources[0]
      if (unit.name) {
        label = unit.name
        if (differential) label = `${label}${[" P", " N"][leg]}`
      }
      const style = {
        label,
        hue,
        lightness,
        color: routeHue({ hue, lightness }),
        unitIntervalSeconds: unit.unitIntervalSeconds,
        differential,
      }
      for (const id of net.sources) sources.set(id, style)
      for (const id of net.ids) ports.set(id, style)
    }
  return { sources, ports }
}
