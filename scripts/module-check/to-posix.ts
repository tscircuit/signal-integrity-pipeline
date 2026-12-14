import { sep } from "node:path"

/** Normalizes a native path to forward slashes so reports and comparisons match on every OS. */
export const toPosix = (p: string): string => p.split(sep).join("/")
