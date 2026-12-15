import ts from "typescript"

/** Calls the callback on a node and every descendant, depth first. */
export function visit(node: ts.Node, fn: (n: ts.Node) => void): void {
  fn(node)
  ts.forEachChild(node, (c) => visit(c, fn))
}
