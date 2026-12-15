import ts from "typescript"
import { assertionWords } from "./assertion-words"
import type { AssertionLiterals } from "./types"
import { visit } from "./visit"

/** Records strings and words from regex literals in an assertion or table of assertion inputs. */
export function assertionLiterals(root: ts.Node): AssertionLiterals {
  const found: AssertionLiterals = new Set()
  visit(root, (n) => {
    if (ts.isStringLiteralLike(n)) found.add(n.text)
    if (ts.isRegularExpressionLiteral(n))
      for (const word of assertionWords(n.text)) found.add(word)
  })
  return found
}
