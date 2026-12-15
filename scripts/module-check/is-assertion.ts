import ts from "typescript"
import { ASSERTIONS } from "./constants"
import { startsWithWord } from "./starts-with-word"

/** True for calls to assert.*, expect, rejects, throws and related assertion helpers. */
export function isAssertion({
  node,
  source,
}: {
  node: ts.Node
  source: ts.SourceFile
}): boolean {
  if (!ts.isCallExpression(node)) return false
  const callee = node.expression.getText(source)
  return callee
    .split(".")
    .some((part) =>
      ASSERTIONS.some((word) => startsWithWord({ text: part, word })),
    )
}
