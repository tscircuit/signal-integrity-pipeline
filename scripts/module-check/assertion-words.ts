import { isWordCharacter } from "./is-word-character"
import type { AssertionLiterals } from "./types"

/** Extracts ASCII words from a test assertion's regular expression literal. */
export function assertionWords(text: string): AssertionLiterals {
  const words: AssertionLiterals = new Set()
  let word = ""
  for (const char of text) {
    if (isWordCharacter(char)) {
      word += char
      continue
    }
    if (word) {
      words.add(word)
      word = ""
    }
  }
  if (word) words.add(word)
  return words
}
