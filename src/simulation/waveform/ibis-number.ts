import { digitEnd } from "./digit-end"
import { thresholdUnits } from "./receiver-threshold-shared"

/** Typical value of an IBIS number with an optional SI suffix (`0.8`, `800m`, `1.2V`). */
export function ibisNumber(text: string): number | undefined {
  let start = 0
  if (text[0] === "+" || text[0] === "-") start = 1
  let end = digitEnd({ text, start })
  if (text[end] === ".") {
    const fraction = digitEnd({ text, start: end + 1 })
    if (fraction > end + 1) end = fraction
    else if (end > start) end++
  }
  if (end === start) return undefined
  if (text[end] === "e" || text[end] === "E") {
    let exponent = end + 1
    if (text[exponent] === "+" || text[exponent] === "-") exponent++
    const exponentEnd = digitEnd({ text, start: exponent })
    if (exponentEnd > exponent) end = exponentEnd
  }
  const parsed =
    Number(text.slice(0, end)) * (thresholdUnits.get(text[end]) ?? 1)
  return Number.isFinite(parsed) ? parsed : undefined
}
