import type { SourcePortId } from "../../board"
import type { SpiceNodeName } from "../types"
import type { ConnectedGroups } from "./group-connected-vertices"

/** Source-port IDs along a differential leg. */
type DifferentialLegSourcePortIds = SourcePortId[]

/** SPICE nodes grouped by connectivity through traces. */
type SpiceNodeGroups = ConnectedGroups<SpiceNodeName>

export type { DifferentialLegSourcePortIds, SpiceNodeGroups }
