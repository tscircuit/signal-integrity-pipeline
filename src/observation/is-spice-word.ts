import { skipWord } from "./skip-word"

/** Check that a name or type contains exactly one nonempty field. */
export function isSpiceWord(text: string): boolean {
  return text.length > 0 && skipWord({ text, start: 0 }) === text.length
}
