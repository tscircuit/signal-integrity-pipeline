import { isWordCharacter } from "./is-word-character"

/** Recognizes an assertion name ending at a word boundary. */
export function startsWithWord({
  text,
  word,
}: {
  text: string
  word: string
}): boolean {
  return text.startsWith(word) && !isWordCharacter(text[word.length] ?? "")
}
