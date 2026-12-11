import { HTML_OPENING_TAG, WORD_CHARACTERS } from "./source-shared"

/** Detects common HTML document openings in place of IBIS text. */
export function containsHtmlOpening(text: string): boolean {
  let opening = text.trimStart()
  if (opening.slice(0, "<!doctype".length).toLowerCase() === "<!doctype") {
    const rest = opening.slice("<!doctype".length)
    if (rest === rest.trimStart()) return false
    opening = `<${rest.trimStart()}`
  }
  if (
    opening.slice(0, HTML_OPENING_TAG.length).toLowerCase() !== HTML_OPENING_TAG
  )
    return false
  const next = opening[HTML_OPENING_TAG.length] ?? ""
  return next === "" || !WORD_CHARACTERS.includes(next)
}
