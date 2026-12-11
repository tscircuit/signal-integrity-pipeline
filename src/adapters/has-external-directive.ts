import { isDirectiveWordCharacter } from "./is-directive-word-character"

/** Recognize external directives at the start of a deck line, after optional indentation. */
export function hasExternalDirective(deck: string): boolean {
  const directives = [
    "control",
    "include",
    "inc",
    "lib",
    "sp",
    "hdl",
    "osdi",
    "pre_osdi",
  ]
  let atLineStart = true
  for (let index = 0; index < deck.length; index++) {
    const character = deck[index]
    if (
      character === "\n" ||
      character === "\r" ||
      character === "\u2028" ||
      character === "\u2029"
    ) {
      atLineStart = true
      continue
    }
    if (!atLineStart || character.trim() === "") continue
    atLineStart = false
    if (character !== ".") continue
    const start = index + 1
    for (const directive of directives) {
      const end = start + directive.length
      if (
        deck.slice(start, end).toLowerCase() === directive &&
        !isDirectiveWordCharacter(deck[end])
      )
        return true
    }
  }
  return false
}
