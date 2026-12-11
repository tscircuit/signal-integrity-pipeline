import type { SourceTrace } from "circuit-json"
import type { Contact } from "../model"

/** A trace rejected by the scoped copper audit and the reason it was rejected. */
type TraceRejection = { sourceTrace: SourceTrace; message: string }

/** Supported channel traces and rejections from auditing the scoped copper. */
type ChannelTraceAudit = {
  traceContacts: Contact[]
  rejections: TraceRejection[]
}

export type { ChannelTraceAudit, TraceRejection }
