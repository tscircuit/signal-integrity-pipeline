import { isDigit } from "./is-digit"
import { END_OF_DIRECTIVE } from "./solver-middleware-shared"

/** ASCII letters, digits and underscore can extend a directive name. */
export function isDirectiveWordCharacter(
  character: string = END_OF_DIRECTIVE,
): boolean {
  return (
    (character >= "A" && character <= "Z") ||
    (character >= "a" && character <= "z") ||
    isDigit(character) ||
    character === "_"
  )
}
