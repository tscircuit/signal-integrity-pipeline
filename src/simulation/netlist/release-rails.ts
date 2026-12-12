import { spiceWords } from "./spice-words"

/** Remove only converter die biases paired with a package link. Keep its current-sensing source. */
export function releaseRails(source: string): string {
  const lines = source.split("\n")
  return lines
    .filter((line, i) => {
      if (!line.trimStart().toUpperCase().startsWith("VDIE")) return true
      const [name, die, ground, voltage, ...extra] = spiceWords(line.trim())
      const suffix = name.slice("VDIE".length)
      const [link, start, end, zero] = spiceWords(lines[i + 1]?.trim() ?? "")
      if (
        !suffix ||
        die !== `DIE${suffix}` ||
        ground !== "0" ||
        !Number.isFinite(Number(voltage)) ||
        extra.length ||
        link !== `VPKG${suffix}` ||
        !start ||
        end !== die ||
        zero !== "0"
      )
        throw new Error("Unrecognized IBIS die bias and package connection")
      return false
    })
    .join("\n")
}
