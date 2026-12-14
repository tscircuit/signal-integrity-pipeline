import { fail } from "../diagnostics"
import { spiceWords } from "../netlist/spice-words"
import { spiceNumber } from "./spice-number"

/** One linear element and all terminals that can transfer current. */
export interface LinearPart {
  name: string
  nodes: string[]
  line: string
}
/** A checked flat transient, with output-only controls separated from electrical elements. */
export interface LinearDeck {
  header: string[]
  parts: LinearPart[]
  fixed: Set<string>
  saves: string[]
  differences: { name: string; positive: string; negative: string }[]
  transient: string
  durationSeconds: number
}

/** Parse a deliberately small grammar. Never pass user control commands to a worker. */
export function linearDeck(deck: string): LinearDeck {
  const [, ...lines] = deck.split("\n")
  const header = ["Independent linear transient"]
  const logical: string[] = []
  for (const raw of lines) {
    const line = raw.trim().toLowerCase()
    if (!line || line.startsWith("*")) continue
    if (line.startsWith("+") && logical.length)
      logical[logical.length - 1] += ` ${line.slice(1).trim()}`
    else logical.push(line)
  }
  const fixed = new Set(["0"])
  const parameters = new Set<string>()
  const names = new Set<string>()
  const saves: string[] = []
  const differences: LinearDeck["differences"] = []
  const parts: LinearPart[] = []
  let transient = ""
  let durationSeconds = 0
  if (logical.pop() !== ".end")
    fail("simulation_capability", "Expected a final .end")
  const control = logical.indexOf(".control")
  if (control >= 0) {
    const commands = logical.splice(control)
    const write = spiceWords(commands.at(-3) ?? "")
    if (
      commands[1] !== "run" ||
      commands.at(-4) !== "set filetype=binary" ||
      write.length !== 3 ||
      write[0] !== "write" ||
      write[2] !== "all" ||
      commands.at(-2) !== "quit" ||
      commands.at(-1) !== ".endc"
    )
      fail("simulation_capability", "Unsupported SPICE control block")
    for (const command of commands.slice(2, -4)) {
      const [letWord, name, equals, positive, minus, negative, ...extra] =
        spiceWords(command)
      if (
        letWord !== "let" ||
        equals !== "=" ||
        minus !== "-" ||
        !negative ||
        extra.length ||
        name === "time" ||
        differences.some((d) => d.name === name)
      )
        fail(
          "simulation_capability",
          "Only differences of saved voltages are supported",
        )
      differences.push({ name, positive, negative })
    }
  }
  for (const line of logical) {
    const [name, ...args] = spiceWords(line)
    if (name === ".param") {
      for (const pair of args) {
        const [key, value, ...extra] = pair.split("=")
        if (
          !key ||
          !value ||
          extra.length ||
          parameters.has(key) ||
          [...key].some(
            (c) => !"abcdefghijklmnopqrstuvwxyz0123456789_".includes(c),
          )
        )
          fail("simulation_capability", "Expected unique scalar parameters")
        spiceNumber(value)
        parameters.add(key)
      }
      header.push(line)
      continue
    }
    if (name === ".save") {
      saves.push(...args)
      continue
    }
    if (name === ".tran") {
      if (
        transient ||
        args.length < 2 ||
        args.length > 4 ||
        spiceNumber(args[0]) <= 0 ||
        (args[2] !== undefined && spiceNumber(args[2]) !== 0) ||
        (args[3] !== undefined && spiceNumber(args[3]) <= 0)
      )
        fail("simulation_timing", "Expected one zero-start transient")
      durationSeconds = spiceNumber(args[1])
      transient = line
      continue
    }
    if (names.has(name) || !"rcltv".includes(name[0]))
      fail(
        "simulation_capability",
        `Unsupported or duplicate device/directive ${name}`,
      )
    names.add(name)
    let count = 2
    if (name[0] === "t") count = 4
    const nodes = args.slice(0, count)
    const values = args.slice(count)
    if (
      nodes.length !== count ||
      [name, ...nodes].some((word) =>
        [...word].some(
          (c) => !"abcdefghijklmnopqrstuvwxyz0123456789_".includes(c),
        ),
      ) ||
      nodes.includes("gnd")
    )
      fail(
        "simulation_capability",
        `Invalid terminals on ${name}, use node 0 for ground`,
      )
    if (name[0] === "v") {
      if (values.length === 1) {
        spiceNumber(values[0])
        if (nodes[1] === "0") {
          if (fixed.has(nodes[0]))
            fail("electrical_input", "Conflicting ideal voltage references")
          fixed.add(nodes[0])
          header.push(line)
          continue
        }
      } else {
        const source = values.join(" ")
        if (!source.startsWith("pwl(") || !source.endsWith(")"))
          fail("simulation_capability", "Expected a DC or PWL voltage source")
        const points = spiceWords(source.slice(4, -1))
        if (points.length < 4 || points.length % 2)
          fail("electrical_input", "Expected PWL time and voltage pairs")
        for (const token of points) spiceNumber(token)
      }
    } else {
      if (name[0] === "t") {
        if (
          values.length !== 2 ||
          !values[0].startsWith("z0=") ||
          !values[1].startsWith("td=")
        )
          fail(
            "simulation_capability",
            "Expected a lossless line with Z0 and TD",
          )
      } else if (values.length !== 1)
        fail("simulation_capability", "Expected a scalar passive")
      for (const field of values) {
        let value = field
        if (name[0] === "t") value = field.slice(3)
        if (
          value.startsWith("{") &&
          value.endsWith("}") &&
          parameters.has(value.slice(1, -1))
        )
          continue
        spiceNumber(value)
      }
    }
    parts.push({ name, nodes, line })
  }
  if (!transient || durationSeconds <= 0 || !saves.length)
    fail("simulation_timing", "Missing transient or saved voltages")
  if (
    new Set(saves).size !== saves.length ||
    differences.some(
      (d) =>
        !saves.includes(d.positive) ||
        !saves.includes(d.negative) ||
        saves.includes(d.name),
    )
  )
    fail("simulation_probe", "Missing or duplicate output")
  return {
    header,
    parts,
    fixed,
    saves,
    differences,
    transient,
    durationSeconds,
  }
}
