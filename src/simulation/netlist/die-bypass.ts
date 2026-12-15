import { type CircuitJson, selectPort } from "../../board"
import type { Modeling, Netlist } from "../../model"
import { fail } from "../diagnostics"
import { spiceWords } from "./spice-words"

/** Stamp a declared aggregate branch inside the wrapper that owns the selected buffer. */
export function dieBypass({
  models,
  circuit,
  feed,
}: {
  models: Netlist["models"]
  circuit: CircuitJson
  feed: Modeling["supplyImpedance"]
}): Netlist["models"] {
  if (!feed?.dieBypass?.length) return models
  const branches = models.map(() => new Map<string, string[]>())
  for (const [i, branch] of feed.dieBypass.entries()) {
    const {
      signal,
      capacitanceF: c,
      resistanceOhms: r,
      inductanceH: l,
    } = branch
    const subjects = [
      { kind: "option" as const, id: `supplyImpedance.dieBypass[${i}]` },
    ]
    if (![c, r, l].every(Number.isFinite) || c <= 0 || r < 0 || l < 0)
      fail(
        "electrical_input",
        "A die bypass needs positive capacitance and explicit nonnegative series resistance and inductance",
        { subjects },
      )
    const id = selectPort({ circuit, selector: signal }).source_port_id
    const matches = models.flatMap(({ metadata }, index) => {
      const rails = metadata.packageRails
      if (rails?.dieRails !== "package") return []
      return rails.buffers
        .filter((b) => b.port === id)
        .map((b) => ({ index, rails, nodes: b.nodes }))
    })
    if (matches.length !== 1)
      fail(
        "supply_reference",
        `${id}: expected one active package-fed buffer for die bypass`,
        { subjects },
      )
    const { index, rails, nodes } = matches[0]
    const { pullup: up, pulldown: down } = nodes
    if (
      up === down ||
      ![up, down].every((node) =>
        rails.railPins.some(
          (pin) =>
            pin.dieNode === node &&
            pin.boardNode !== node &&
            pin.branchPin &&
            !pin.dieBiasSource,
        ),
      )
    )
      fail(
        "supply_reference",
        `${id}: die bypass requires two distinct rails with physical package branches`,
        { subjects },
      )
    const key = [up, down].sort().join(" ")
    if (branches[index].has(key))
      fail(
        "electrical_input",
        `${id}: declare one aggregate bypass per shared die rail pair`,
        { subjects },
      )
    const tag = `SIPDIE${i}`
    const lines: string[] = []
    let node = up
    if (r > 0) {
      lines.push(`R${tag} ${node} ${tag}r ${r}`)
      node = `${tag}r`
    }
    if (l > 0) {
      lines.push(`L${tag} ${node} ${tag}l ${l}`)
      node = `${tag}l`
    }
    lines.push(`C${tag} ${node} ${down} ${c}`)
    branches[index].set(key, lines)
  }
  return models.map((model, i) => {
    if (!branches[i].size) return model
    const lines = model.source.split("\n")
    const end = lines.findIndex(
      (line) => spiceWords(line)[0].toLowerCase() === ".ends",
    )
    if (end < 0)
      fail("ibis_contract", "Missing end of package wrapper for die bypass")
    return {
      ...model,
      source: [
        ...lines.slice(0, end),
        ...Array.from(branches[i].values()).flat(),
        ...lines.slice(end),
      ].join("\n"),
      warnings: [
        ...model.warnings,
        "Caller-supplied aggregate die bypass across package rails. Switching weights remain fixed at the selected IBIS bias.",
      ],
    }
  })
}
