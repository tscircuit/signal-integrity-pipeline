/** Recognize the letters, digits and underscore used in diagnostic word boundaries. */
export function isWordCharacter(character?: string): boolean {
  if (character === undefined) return false
  return (
    character === "_" ||
    (character >= "a" && character <= "z") ||
    (character >= "A" && character <= "Z") ||
    (character >= "0" && character <= "9")
  )
}
