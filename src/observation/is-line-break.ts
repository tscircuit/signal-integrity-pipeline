import { LINE_ENDINGS } from "./spice-vectors-shared"

/** Recognize all JavaScript line terminators. */
export function isLineBreak(character: string): boolean {
  return LINE_ENDINGS.includes(character)
}
