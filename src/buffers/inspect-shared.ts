import type { InspectedPin } from "./inspected-pin"

/** A physical IBIS pin and the Circuit JSON port that uses it. */
type PinBinding = Pick<
  InspectedPin,
  "corner" | "port" | "pin" | "model" | "component"
>

/** IBIS pin assignments that do not select a signal buffer. */
const NON_SIGNAL_MODELS = ["power", "gnd", "nc"]

export { type PinBinding, NON_SIGNAL_MODELS }
