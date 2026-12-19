import { ibisLinePrefix } from "./ibis-line-prefix"
import { ibisNumber } from "./ibis-number"
import { skipWhitespace } from "./skip-whitespace"
import { tokenEnd } from "./token-end"

/** One keyword's typical value inside this model's section. */
export function modelThreshold({
  section,
  name,
}: {
  section: string | undefined
  name: "Vinl" | "Vinh"
}): number | undefined {
  if (section === undefined) return undefined
  const prefix = name.toLowerCase()
  let from = 0
  while (from < section.length) {
    const keyword = ibisLinePrefix({
      text: section,
      prefix,
      from,
    })
    if (!keyword) return undefined
    const boundary = section[keyword.end]
    if (boundary !== undefined && boundary !== "=" && boundary.trim() !== "") {
      from = keyword.end
      continue
    }
    let start = skipWhitespace({ text: section, start: keyword.end })
    if (section[start] === "=")
      start = skipWhitespace({ text: section, start: start + 1 })
    return ibisNumber(section.slice(start, tokenEnd({ text: section, start })))
  }
  return undefined
}
