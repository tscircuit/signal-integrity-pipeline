import type { TraceWire } from "../board"

type WireEndpoints = Pick<TraceWire, "startPoint" | "endPoint">

export type { WireEndpoints }
