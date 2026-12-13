import type { CircuitJsonUtilObjects } from "@tscircuit/circuit-json-util"
import type { IbisCorner } from "@tscircuit/ibis-to-spice"
import type { ConnectivityMap } from "circuit-json-to-connectivity-map"
import type { SourcePortId } from "../board"
import { componentSelector } from "./component-selector"
import { netKey } from "./net-key"

/** Significant digits kept when printing an IBIS reference voltage. */
const VOLTAGE_DIGITS = 6

/** One IBIS reference voltage and the board port it applies to. */
interface ReferenceBias {
  port: SourcePortId
  voltage: number
}

/** Explain which components need which voltage on one shared reference net. */
export function disagreeingReferenceMessage({
  db,
  connectivity,
  first,
  second,
  corner,
}: {
  db: CircuitJsonUtilObjects
  connectivity: ConnectivityMap
  first: ReferenceBias
  second: ReferenceBias
  corner: IbisCorner
}): string {
  const key = netKey({ connectivity, id: first.port })
  const net = db.source_net
    .list()
    .find(
      (record) => netKey({ connectivity, id: record.source_net_id }) === key,
    )
  let subject = "The shared reference net"
  if (net) subject = `Net ${net.name}`
  const needs = [first, second].map(
    ({ port, voltage }) =>
      `${componentSelector({ db, port })} needs ${Number(voltage.toPrecision(VOLTAGE_DIGITS))} V`,
  )
  return `${subject}: ${needs.join(" and ")} at the ${corner} IBIS corner; add a <voltagesource> to set it.`
}
