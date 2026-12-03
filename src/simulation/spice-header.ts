import { isLineBreak } from "./is-line-break"
import { subcircuitNameRange } from "./netlist/subcircuit-name-range"

const SUBCIRCUIT_DIRECTIVE = ".subckt"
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
