import { SOURCE_EXTENSIONS } from "./constants"

/** Whether the filename ends in a JS or TS source extension. */
export const isSourceFile = (name: string): boolean =>
  SOURCE_EXTENSIONS.some((ext) => name.endsWith(ext))
