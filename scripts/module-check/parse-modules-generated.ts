import ts from "typescript"
import type { GeneratedModuleLiterals } from "./types"
import { visit } from "./visit"

/** The string literals of the DomainName and DiagnosticCode unions, read from the AST. */
export function parseModulesGenerated(text: string): GeneratedModuleLiterals {
  const sf = ts.createSourceFile(
    "modules.generated.ts",
    text,
    ts.ScriptTarget.Latest,
    true,
  )
  const result = { domains: new Set<string>(), codes: new Set<string>() }
  for (const s of sf.statements) {
    if (!ts.isTypeAliasDeclaration(s)) continue
    let into: Set<string> | undefined
    if (s.name.text === "DomainName") into = result.domains
    if (s.name.text === "DiagnosticCode") into = result.codes
    if (into)
      visit(s.type, (n) => {
        if (ts.isLiteralTypeNode(n) && ts.isStringLiteral(n.literal))
          into.add(n.literal.text)
      })
  }
  return result
}
