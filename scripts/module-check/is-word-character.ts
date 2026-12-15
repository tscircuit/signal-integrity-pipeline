import { WORD_CHARACTERS } from "./constants"

/** Checks the letters, digits and underscore that form an ASCII word. */
export const isWordCharacter = (char: string): boolean =>
  char.length === 1 && WORD_CHARACTERS.includes(char)
