import { findConnectedNetworks } from "circuit-json-to-connectivity-map"
import { fail } from "../diagnostics"
import type { LinearDeck } from "./linear-deck"

/** All devices connected through any unknown voltage stay in one job. */
export interface IndependentJob {
  deck: string
  saves: string[]
  devices: string[]
}

/** Only ground and literal grounded ideal DC sources have prescribed potentials. */
export function independentJobs(
  input: LinearDeck & { relaxLineBreakpoints?: boolean },
): IndependentJob[] {
  const { parts, header, transient, fixed, saves } = input
  const edges = parts.map(({ name, nodes }) => [
    `device:${name}`,
    ...nodes.filter((n) => !fixed.has(n)).map((n) => `node:${n}`),
  ])
  const groups = Object.values(findConnectedNetworks(edges)).map(
    (network) => new Set(network),
  )
  const known = new Set(parts.flatMap((part) => part.nodes))
  if (
    !groups.length ||
    parts.some(
      (part, i) =>
        edges[i].length === 1 ||
        !groups.some((group) => group.has(`device:${part.name}`)),
    )
  )
    fail(
      "simulation_capability",
      "Expected a free terminal on every passive or signal source",
    )
  for (const save of saves) {
    const node = save.slice(2, -1)
    if (
      !save.startsWith("v(") ||
      !save.endsWith(")") ||
      node === "0" ||
      (!known.has(node) && !fixed.has(node))
    )
      fail("simulation_probe", `Expected a saved node voltage, got ${save}`)
  }
  return groups.map((group, index) => {
    const devices = parts.filter((part) => group.has(`device:${part.name}`))
    const outputs = saves.filter((save) => {
      const node = save.slice(2, -1)
      return group.has(`node:${node}`) || (index === 0 && fixed.has(node))
    })
    if (!outputs.length)
      fail(
        "simulation_probe",
        "Each independent component needs a saved voltage",
      )
    return {
      devices: devices.map((d) => d.name),
      saves: outputs,
      deck: [
        ...header,
        ...devices.map(({ name, line }) => {
          if (!input.relaxLineBreakpoints || !name.startsWith("t")) return line
          // |a-b| <= 2 max(|a|,|b|) for successive slopes in ngspice TRAaccept.
          return `${line} REL=2`
        }),
        `.save ${outputs.join(" ")}`,
        transient,
        ".end",
        "",
      ].join("\n"),
    }
  })
}
