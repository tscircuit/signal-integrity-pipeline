import { SOURCE_EXTENSIONS } from "./constants"

/** Whether the filename ends in a JS or TS test extension. */
export const isTestFile = (name: string): boolean =>
  SOURCE_EXTENSIONS.some((ext) => name.endsWith(`.test${ext}`))
