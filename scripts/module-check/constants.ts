/** Begin with no preserved exports when the generated file is absent. */
export const EMPTY_GENERATED_SOURCE = ""

export const SOURCE_EXTENSIONS = [
  ".ts",
  ".mts",
  ".cts",
  ".tsx",
  ".js",
  ".mjs",
  ".cjs",
  ".jsx",
]

export const WORD_CHARACTERS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_"

export const ASSERTIONS = [
  "assert",
  "expect",
  "rejects",
  "throws",
  "doesNotThrow",
  "doesNotReject",
  "equal",
  "strictEqual",
  "deepEqual",
  "deepStrictEqual",
  "match",
  "ok",
  "partialDeepStrictEqual",
]

/** ISO dates use a four-digit year, two-digit month and two-digit day. */
export const ISO_DATE_LENGTH = 10

export const ISO_MONTH_SEPARATOR = 4

export const ISO_DAY_SEPARATOR = 7
