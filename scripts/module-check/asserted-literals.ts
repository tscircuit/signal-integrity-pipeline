import ts from "typescript"
import { assertionLiterals } from "./assertion-literals"
import { isAssertion } from "./is-assertion"
import { parse } from "./parse"
import type { AssertionLiterals } from "./types"
import { visit } from "./visit"

/**
 * Finds asserted diagnostic names, both directly in assertion arguments and in a for-of table
 * when the loop body makes an assertion.
 */
export function assertedLiterals(file: string): AssertionLiterals {
  const found: AssertionLiterals = new Set()
  const source = parse(file)
  visit(source, (node) => {
    if (ts.isCallExpression(node) && isAssertion({ node, source })) {
      for (const root of node.arguments)
        for (const literal of assertionLiterals(root)) found.add(literal)
    }
    if (!ts.isForOfStatement(node)) return
    let asserts = false
    visit(node.statement, (statement) => {
      if (isAssertion({ node: statement, source })) asserts = true
    })
    if (asserts)
      for (const literal of assertionLiterals(node.expression))
        found.add(literal)
  })
  return found
}
