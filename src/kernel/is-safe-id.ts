import { ID_CHARACTERS } from "./ids-shared"

/** Checks the ASCII characters permitted in a serialized simulation identifier. */
export function isSafeId(id: string): boolean {
  if (!id.length) return false
  for (const char of id) if (!ID_CHARACTERS.includes(char)) return false
  return true
}
