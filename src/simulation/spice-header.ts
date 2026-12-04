/** Start and end offsets in the source text. */
export type StringOffsets = {
  start: number
  end: number
}

const SUBCIRCUIT_DIRECTIVE = ".subckt"

/** JavaScript line feed, carriage return, line separator and paragraph separator. */
const LINE_TERMINATORS = ["\n", "\r", "\u2028", "\u2029"]

/** Read the subcircuit name from a single unindented SPICE declaration. */
export function spiceSubcircuitName(line: string): string | undefined {
  const name = subcircuitNameRange({ text: line, start: 0 })
  return name && line.slice(name.start, name.end)
}

/** A SPICE subcircuit name and its unparsed terminal field. */
type SpiceSubcircuitHeader = [name: string, terminals: string]

/** Find the first unindented subcircuit declaration with a terminal field. */
export function spiceSubcircuitHeader(
  source: string,
): SpiceSubcircuitHeader | null {
  let start = 0
  while (start < source.length) {
    let lineEnd = start
    while (lineEnd < source.length && !isLineBreak(source[lineEnd])) lineEnd++
    let nextStart = lineEnd
    if (nextStart < source.length) {
      if (source[nextStart] === "\r" && source[nextStart + 1] === "\n") {
        nextStart += 2
      } else {
        nextStart += 1
      }
    }

    const headerEnd = start + SUBCIRCUIT_DIRECTIVE.length
    const hasHeaderEnd =
      headerEnd === lineEnd ||
      (headerEnd < lineEnd &&
        source[headerEnd].trim() === "" &&
        !isLineBreak(source[headerEnd]))
    let isHeaderMatch = headerEnd <= lineEnd && hasHeaderEnd
    if (isHeaderMatch) {
      for (let i = 0; i < SUBCIRCUIT_DIRECTIVE.length; i++) {
        const expected = SUBCIRCUIT_DIRECTIVE[i]
        if (
          source[start + i] !== expected &&
          source[start + i] !== expected.toUpperCase()
        ) {
          isHeaderMatch = false
          break
        }
      }
    }
    if (!isHeaderMatch) {
      start = nextStart
      continue
    }

    let firstEnd = lineEnd
    while (
      firstEnd > start &&
      source[firstEnd - 1].trim() === "" &&
      !isLineBreak(source[firstEnd - 1])
    ) {
      firstEnd--
    }
    const parts = [source.slice(start, firstEnd)]
    let cursor = nextStart
    while (cursor < source.length) {
      let lineStart = cursor
      while (
        lineStart < source.length &&
        source[lineStart].trim() === "" &&
        !isLineBreak(source[lineStart])
      ) {
        lineStart++
      }
      if (lineStart >= source.length || source[lineStart] !== "+") break
      let segmentEnd = lineStart + 1
      while (segmentEnd < source.length && !isLineBreak(source[segmentEnd])) {
        segmentEnd++
      }
      let segmentStart = lineStart + 1
      while (segmentStart < segmentEnd && source[segmentStart].trim() === "") {
        segmentStart++
      }
      let partEnd = segmentEnd
      while (partEnd > segmentStart && source[partEnd - 1].trim() === "") {
        partEnd--
      }
      if (partEnd > segmentStart) {
        parts.push(source.slice(segmentStart, partEnd))
      }
      cursor = segmentEnd
      if (cursor < source.length) {
        if (source[cursor] === "\r" && source[cursor + 1] === "\n") {
          cursor += 2
        } else {
          cursor += 1
        }
      }
    }

    const line = parts.join(" ")
    const name = subcircuitNameRange({ text: line, start: 0 })
    if (name && name.end < line.length && line[name.end].trim() === "") {
      let terminalStart = name.end
      while (terminalStart < line.length && line[terminalStart].trim() === "") {
        terminalStart++
      }
      if (terminalStart < line.length) {
        return [line.slice(name.start, name.end), line.slice(terminalStart)]
      }
    }
    start = cursor
  }
  return null
}

/** Split whitespace-delimited SPICE fields, retaining an empty field for blank input. */
export function spiceWords(text: string): string[] {
  const words: string[] = []
  let start = skipWhitespace({ text, start: 0 })
  while (start < text.length) {
    const end = skipWord({ text, start })
    words.push(text.slice(start, end))
    start = skipWhitespace({ text, start: end })
  }
  if (!words.length) return [""]
  return words
}

/** Locate the name after an exact directive and a required whitespace separator. */
function subcircuitNameRange({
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
    isLineBreak(separator)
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
    !isLineBreak(text[nameStart])
  ) {
    nameStart++
  }
  if (nameStart === text.length || isLineBreak(text[nameStart])) return
  return { start: nameStart, end: skipWord({ text, start: nameStart }) }
}

/** Advance across whitespace recognized by JavaScript's string trimming. */
function skipWhitespace({
  text,
  start,
}: {
  text: string
  start: number
}): number {
  while (start < text.length && text[start].trim() === "") start++
  return start
}

/** Advance to the whitespace after a word, or to the end of the string. */
function skipWord({ text, start }: { text: string; start: number }): number {
  while (start < text.length && text[start].trim() !== "") start++
  return start
}

/** Recognize all JavaScript line terminators. */
function isLineBreak(character: string): boolean {
  return LINE_TERMINATORS.includes(character)
}
