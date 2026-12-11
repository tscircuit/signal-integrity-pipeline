/** This many significant digits preserve double-precision values in SPICE decks. */
const SPICE_SIGNIFICANT_DIGITS = 17

/** One second contains this many milliseconds. */
const MILLISECONDS_PER_SECOND = 1000

/** Without a declared duty cycle, a square pulse stays high for half the period. */
const DEFAULT_DUTY_CYCLE = 0.5

interface ElectricalValue {
  input: unknown
  label: string
  positive?: boolean
}

/** Behavioral and controlled-source device prefixes excluded from placed passive subcircuits. */
const UNSUPPORTED_SPICE_DEVICES = "BESGWFTbesgwft"

const unsupportedSpiceDirectives = [
  "include",
  "lib",
  "control",
  "end",
  "tran",
  "ac",
  "dc",
]

/** The two terminals on a SPICE resistor or inductor line. */
type SpiceTerminalPair = [first: string, second: string]

/** Resistor and inductor device prefixes used to find DC-connected terminals. */
const DC_SPICE_DEVICES = "RLrl"

export {
  type ElectricalValue,
  SPICE_SIGNIFICANT_DIGITS,
  UNSUPPORTED_SPICE_DEVICES,
  unsupportedSpiceDirectives,
  type SpiceTerminalPair,
  DC_SPICE_DEVICES,
  MILLISECONDS_PER_SECOND,
  DEFAULT_DUTY_CYCLE,
}
