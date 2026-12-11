import type { Line, Text } from "graphics-debug"

/** Boundary and reference annotation for one section interval. */
interface SectionMarks {
  lines: Line[]
  text?: Text
}

export type { SectionMarks }
