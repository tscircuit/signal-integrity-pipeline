import { standardSpiceOptions } from "../simulation"

/** Preserve the original deck by default. Refine space and time together for a sensitivity check. */
export const resolutions = {
  standard: {
    refinement: 1,
    panels: 12,
    spiceOptions: standardSpiceOptions,
  },
  refined: {
    refinement: 2,
    panels: 18,
    spiceOptions: { reltol: 1e-5, abstol: 1e-12, vntol: 1e-8 },
  },
} as const

/** Settings shared by planning, field extraction and the transient deck. */
export type Resolution = (typeof resolutions)[keyof typeof resolutions]
