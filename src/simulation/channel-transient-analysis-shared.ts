/** Allow a relative tolerance for rounded ngspice timestamps at the deck boundaries. */
const TRANSIENT_TIME_TOLERANCE = 1e-8

const solverDiagnostics = ["error", "fatal", "aborted", "timestep too small"]

export { TRANSIENT_TIME_TOLERANCE, solverDiagnostics }
