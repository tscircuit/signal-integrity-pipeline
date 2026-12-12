/**
 * adapters — the `/node` entry. The only module allowed to import node:*.
 * Owns: createNativeSolver (ngspice temp workdir lifecycle, execFile, output collection)
 * and loadIbisSources (contained local files and opt-in HTTPS downloads).
 * Imports: kernel, solver (types), buffers (IbisSources), board (CircuitJson).
 * Package export "./node" points straight here — no src/node.ts pass-through.
 */

export { loadIbisSources } from "./ibis-fs"
export { createNativeSolver } from "./native-solver"
export type { NativeSolverOptions } from "./native-solver-options"
