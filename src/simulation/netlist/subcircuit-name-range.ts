import { isSpiceLineBreak } from "./is-spice-line-break"
import { skipWord } from "./skip-word"

/** Start and end offsets in the source text. */
export type StringOffsets = {
  start: number
  end: number
}

const SUBCIRCUIT_DIRECTIVE = ".subckt"

/** Locate the name after an exact directive and a required same-line whitespace separator. */
export function subcircuitNameRange({
  text,
  start,
}: {
  text: string
  start: number
}): StringOffsets | undefined {
  const directiveEnd = start + SUBCIRCUIT_DIRECTIVE.length
  const separator = text[directiveEnd]
  if (
    separator === undefined ||
    separator.trim() !== "" ||
    isSpiceLineBreak(separator)
  )
    return
  for (let i = 0; i < SUBCIRCUIT_DIRECTIVE.length; i++) {
    const expected = SUBCIRCUIT_DIRECTIVE[i]
    if (
      text[start + i] !== expected &&
      text[start + i] !== expected.toUpperCase()
    )
      return
  }
  let nameStart = directiveEnd
  while (
    nameStart < text.length &&
    text[nameStart].trim() === "" &&
    !isSpiceLineBreak(text[nameStart])
  ) {
    nameStart++
  }
  if (nameStart === text.length || isSpiceLineBreak(text[nameStart])) return
  return { start: nameStart, end: skipWord({ text, start: nameStart }) }
}
