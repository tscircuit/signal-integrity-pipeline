import { readFileSync } from "node:fs"
import ts from "typescript"

/** Reads a file and parses it into a TypeScript AST with parent links set. */
export const parse = (file: string): ts.SourceFile =>
  ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  )
