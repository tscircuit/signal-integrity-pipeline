// House lint rules that ESLint and its plugins do not ship. Wired up in eslint.config.mjs.
import { existsSync } from "node:fs"
import { basename, join, relative, sep } from "node:path"

const MAX_LINES = 500
const SNAPSHOT_DIRECTORY_SUFFIX = "-snapshots"

/** Warns when a TypeScript file is longer than MAX_LINES lines. */
const maxFileLines = {
  meta: {
    type: "suggestion",
    docs: {
      description: `Warn when a TypeScript file is longer than ${MAX_LINES} lines`,
    },
    schema: [],
    messages: {
      tooLong:
        "This file has {{lines}} lines (limit {{max}}). Split it into smaller files. " +
        "If it is important to keep it as one file, add this line at the top with the reason: " +
        "/* eslint-disable local/max-file-lines -- <why this file stays whole> */",
    },
  },
  create(context) {
    return {
      Program(node) {
        const all = context.sourceCode.lines
        // A final newline leaves an empty last entry; it is not a line of the file.
        const lines = all.at(-1) === "" ? all.length - 1 : all.length
        if (lines > MAX_LINES)
          context.report({
            node,
            loc: { line: 1, column: 0 },
            messageId: "tooLong",
            data: { lines, max: MAX_LINES },
          })
      },
    }
  },
}

// Test folders that check the package or the tooling as a whole, not one source file.
const CROSS_CUTTING = ["tests/compat/", "tests/tooling/", "tests/support/"]

/** Matches direct test files and behaviour directories to their source files. */
const testFileMatchesSource = {
  meta: {
    type: "suggestion",
    docs: {
      description: "A test file maps to the source file it tests",
    },
    schema: [],
    messages: {
      noSource: "{{test}} does not match a source file. Expected {{paths}}.",
    },
  },
  /** @returns {import('eslint').Rule.RuleListener} */
  create(context) {
    const root = context.cwd
    const test = relative(root, context.filename).split(sep).join("/")
    if (
      !test.startsWith("tests/") ||
      CROSS_CUTTING.some((dir) => test.startsWith(dir))
    )
      return {}
    const suffix = [".test.ts", ".test.tsx", ".test.mjs"].find((ext) =>
      test.endsWith(ext),
    )
    if (!suffix) return {}
    const base = test.slice("tests/".length, -suffix.length)
    if (
      !base ||
      ["\n", "\r", "\u2028", "\u2029"].some((char) => base.includes(char))
    )
      return {}
    const paths = [`src/${base}.ts`, `src/${base}/index.ts`]
    const separator = base.lastIndexOf("/")
    if (suffix !== ".test.mjs" && base.indexOf("/") < separator) {
      let parent = base.slice(0, separator)
      if (parent.endsWith(SNAPSHOT_DIRECTORY_SUFFIX))
        parent = parent.slice(0, -SNAPSHOT_DIRECTORY_SUFFIX.length)
      paths.push(`src/${parent}.ts`, `src/${parent}/index.ts`)
    }
    if (paths.some((path) => existsSync(join(root, path)))) return {}
    return {
      Program(node) {
        context.report({
          node,
          loc: { line: 1, column: 0 },
          messageId: "noSource",
          data: { test, paths: paths.join(" or ") },
        })
      },
    }
  },
}

/** The nodes that count as "a function" for the signature rule: anything with its own name. */
function namedFunction(node) {
  const parent = node.parent
  if (node.type === "FunctionDeclaration")
    return node.id ? node.id.name : "default export"
  if (
    parent.type === "VariableDeclarator" &&
    parent.init === node &&
    parent.id.type === "Identifier"
  ) {
    return parent.id.name
  }
  if (parent.type === "MethodDefinition" && parent.value === node)
    return parent.key.name ?? "method"
  if (parent.type === "PropertyDefinition" && parent.value === node)
    return parent.key.name ?? "property"
  return undefined
}

/** True when a parameter carries its own type annotation (`x: T`, `x: T = d`, `...xs: T[]`, `{a}: T`). */
function paramTyped(param) {
  if (param.type === "TSParameterProperty") return paramTyped(param.parameter)
  if (param.type === "AssignmentPattern")
    return Boolean(param.left.typeAnnotation)
  return Boolean(param.typeAnnotation)
}

/** Named functions spell out every parameter type and the return type in the signature. */
const typedSignature = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Named functions declare parameter and return types in their signature",
    },
    schema: [],
    messages: {
      param:
        "Function '{{name}}': give parameter {{index}} a type in the signature.",
      returns: "Function '{{name}}': declare the return type in the signature.",
    },
  },
  create(context) {
    function check(node) {
      const name = namedFunction(node)
      if (name === undefined) return
      node.params.forEach((param, i) => {
        if (!paramTyped(param))
          context.report({
            node: param,
            messageId: "param",
            data: { name, index: i + 1 },
          })
      })
      const parent = node.parent
      const noReturnType =
        parent.type === "MethodDefinition" &&
        (parent.kind === "constructor" || parent.kind === "set")
      if (!noReturnType && !node.returnType)
        context.report({
          node: node.id ?? node,
          messageId: "returns",
          data: { name },
        })
    }
    return {
      FunctionDeclaration: check,
      FunctionExpression: check,
      ArrowFunctionExpression: check,
    }
  },
}

/** This syntax defines a callable in the enclosing scope. */
const CALLABLE_DECLARATIONS = new Set([
  "ClassDeclaration",
  "FunctionDeclaration",
  "TSDeclareFunction",
])

/** These expressions define a callable as a value. */
const CALLABLE_EXPRESSIONS = new Set([
  "ArrowFunctionExpression",
  "ClassExpression",
  "FunctionExpression",
])

/** TypeScript expression wrappers leave the underlying callable intact. */
const EXPRESSION_WRAPPERS = new Set([
  "TSAsExpression",
  "TSInstantiationExpression",
  "TSNonNullExpression",
  "TSSatisfiesExpression",
  "TSTypeAssertion",
])

/** Finds the expression inside any TypeScript-only wrappers. */
function unwrapExpression(node) {
  while (node && EXPRESSION_WRAPPERS.has(node.type)) node = node.expression
  return node
}

/** Returns each callable binding defined in a top-level declaration. */
function callableBindings(declaration) {
  if (declaration.type === "VariableDeclaration")
    return declaration.declarations
      .filter(
        ({ id, init }) =>
          id.type === "Identifier" &&
          CALLABLE_EXPRESSIONS.has(unwrapExpression(init)?.type),
      )
      .map(({ id }) => id)
  if (CALLABLE_DECLARATIONS.has(declaration.type) && declaration.id)
    return [declaration.id]
  return []
}

/** Returns the names of imported bindings that a barrel may re-export. */
function importedBindings(body) {
  return new Set(
    body.flatMap((statement) =>
      statement.type === "ImportDeclaration"
        ? statement.specifiers.map(({ local }) => local.name)
        : [],
    ),
  )
}

/** Returns local bindings that an index forwards to its consumers. */
function forwardedBindings(body) {
  return new Set(
    body.flatMap((statement) => {
      if (statement.type === "ExportNamedDeclaration" && !statement.source)
        return statement.specifiers.map(({ local }) => local.name)
      if (
        statement.type === "ExportDefaultDeclaration" &&
        statement.declaration.type === "Identifier"
      )
        return [statement.declaration.name]
      return []
    }),
  )
}

/** An index may forward exports directly or through an imported binding. */
function isBarrelStatement({ statement, imported, forwarded }) {
  if (statement.type === "ImportDeclaration")
    return (
      statement.specifiers.length > 0 &&
      statement.specifiers.every(({ local }) => forwarded.has(local.name))
    )
  if (statement.type === "ExportAllDeclaration") return true
  if (statement.type === "ExportDefaultDeclaration")
    return (
      statement.declaration.type === "Identifier" &&
      imported.has(statement.declaration.name)
    )
  return (
    statement.type === "ExportNamedDeclaration" &&
    !statement.declaration &&
    (statement.source ||
      statement.specifiers.every(({ local }) => imported.has(local.name)))
  )
}

/** Finds top-level definitions regardless of export status; overloads count once. */
function definedCallables(body) {
  const named = new Map()
  const anonymous = []
  for (const statement of body) {
    const value = unwrapExpression(
      statement.type === "TSExportAssignment"
        ? statement.expression
        : (statement.declaration ?? statement),
    )
    for (const id of callableBindings(value)) {
      if (!named.has(id.name)) named.set(id.name, id)
    }
    if (
      CALLABLE_EXPRESSIONS.has(value.type) ||
      (CALLABLE_DECLARATIONS.has(value.type) && !value.id)
    ) {
      anonymous.push(value)
    }
  }
  return [...named.values(), ...anonymous].sort(
    (a, b) => a.range[0] - b.range[0],
  )
}

/** Implementation files own at most one top-level callable; indices forward exports. */
const oneFunctionPerFile = {
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Allow one top-level callable per implementation file and only re-exports in indices",
    },
    schema: [],
    messages: {
      extraCallable:
        "Move this function or class to its own file (private helpers count).",
      barrelOnly: "An index.ts barrel may only re-export from other files.",
    },
  },
  create(context) {
    return {
      Program({ body }) {
        if (basename(context.filename) === "index.ts") {
          const imported = importedBindings(body)
          const forwarded = forwardedBindings(body)
          for (const statement of body) {
            if (!isBarrelStatement({ statement, imported, forwarded }))
              context.report({ node: statement, messageId: "barrelOnly" })
          }
          return
        }
        for (const node of definedCallables(body).slice(1))
          context.report({ node, messageId: "extraCallable" })
      },
    }
  },
}

export default {
  meta: { name: "local" },
  rules: {
    "max-file-lines": maxFileLines,
    "one-function-per-file": oneFunctionPerFile,
    "test-file-matches-source": testFileMatchesSource,
    "typed-signature": typedSignature,
  },
}
