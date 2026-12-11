import { LINE_TERMINATORS } from "./spice-header-shared"

/** Recognize all JavaScript line terminators. */
export function isLineBreak(character: string): boolean {
  return LINE_TERMINATORS.includes(character)
}
