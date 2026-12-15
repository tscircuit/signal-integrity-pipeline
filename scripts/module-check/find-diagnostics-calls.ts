import ts from "typescript"
import { isSourceFile } from "./is-source-file"
import { parse } from "./parse"
import type { DiagnosticsCall } from "./types"
import { unwrap } from "./unwrap"
import { visit } from "./visit"
import { walk } from "./walk"

/** Every `diagnostics(...)` call in a module's sources, with its literal tuple parsed from the AST. */
export function findDiagnosticsCalls(root: string): DiagnosticsCall[] {
  const calls: DiagnosticsCall[] = []
  for (const file of walk({ dir: root, keep: isSourceFile }))
    visit(parse(file), (n) => {
      if (
        !ts.isCallExpression(n) ||
        !ts.isIdentifier(n.expression) ||
        n.expression.text !== "diagnostics"
      )
        return
      const [d, list] = n.arguments
      const call: DiagnosticsCall = { file }
      if (d && ts.isStringLiteralLike(d)) call.domain = d.text
      const arr = list && unwrap(list)
      if (arr && ts.isArrayLiteralExpression(arr)) {
        const literals = arr.elements.filter(ts.isStringLiteralLike)
        if (literals.length === arr.elements.length)
          call.codes = literals.map((literal) => literal.text)
      }
      if (call.domain === undefined)
        call.problem = "first argument must be a string literal domain"
      else if (!call.codes)
        call.problem =
          "second argument must be an array literal of string literals"
      calls.push(call)
    })
  return calls
}
