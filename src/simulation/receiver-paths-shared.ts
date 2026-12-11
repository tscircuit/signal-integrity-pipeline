import type { PassiveBridge } from "../board"
import type { Connection } from "./connections/connection"
import type { SourceContactId } from "./connections/source-contact-id"

/** A raw wire or passive edge used to distinguish a shorted series path from a termination. */
type WireOrPassive = Connection<SourceContactId, PassiveBridge | null>

export type { WireOrPassive }
