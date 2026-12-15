import type {
  LayerRef,
  PcbCopperPour,
  PcbPort,
  PcbTrace,
  PcbVia,
  SourceNet,
  SourceTrace,
} from "circuit-json"
import type { Stackup } from "./stackup"

/** Extracted board conductors, raw wire sections and stackup for one experiment. */
export interface Copper {
  readonly referenceEdgeLimitMm?: number
  readonly stackup: Stackup & { readonly barrelConductivitySm: number }
  readonly wires: readonly {
    readonly wireIndex: number
    readonly pcbTraceId: PcbTrace["pcb_trace_id"]
    readonly sourceTraceId: SourceTrace["source_trace_id"]
    readonly layer: LayerRef
    readonly widthMm: number
    readonly startPoint: readonly [x: number, y: number]
    readonly endPoint: readonly [x: number, y: number]
    readonly direction: readonly [x: number, y: number]
    readonly longitudinalMinMm: number
    readonly longitudinalMaxMm: number
    readonly lateralOffsetMm: number
    readonly contributingPcbTraceIds?: readonly PcbTrace["pcb_trace_id"][]
    readonly joins?: readonly {
      readonly fromPoint: readonly [x: number, y: number]
      readonly toPoint: readonly [x: number, y: number]
      readonly sourceTraceId: SourceTrace["source_trace_id"]
      readonly pcbTraceId: PcbTrace["pcb_trace_id"]
    }[]
    readonly startTouchesPad?: boolean
    readonly endTouchesPad?: boolean
  }[]
  readonly sections: readonly {
    readonly wires: Copper["wires"]
    readonly startMm: number
    readonly endMm: number
    readonly references: readonly {
      readonly pcbCopperPourId: PcbCopperPour["pcb_copper_pour_id"]
      readonly sourceNetId: SourceNet["source_net_id"]
      readonly layer: LayerRef
      readonly surfaceZMm: number
      readonly lateralGapMm?: number
    }[]
  }[]
  readonly pours: readonly {
    readonly pcbCopperPourId: PcbCopperPour["pcb_copper_pour_id"]
    readonly sourceNetId: SourceNet["source_net_id"]
    readonly layer: LayerRef
    readonly polygon: readonly (readonly (readonly [x: number, y: number])[])[]
  }[]
  readonly vias: readonly {
    readonly pcbViaId?: PcbVia["pcb_via_id"]
    readonly pcbTraceId?: PcbTrace["pcb_trace_id"]
    readonly sourceTraceId?: SourceTrace["source_trace_id"]
    readonly sourceNetId?: SourceNet["source_net_id"]
    readonly layers: readonly LayerRef[]
    readonly point: readonly [x: number, y: number]
    readonly outerDiameterMm: number
    readonly holeDiameterMm?: number
  }[]
  readonly padContacts: readonly {
    readonly pcbPortId: PcbPort["pcb_port_id"]
    readonly point: readonly [x: number, y: number]
    readonly layer: LayerRef
    readonly wireIndex: number
  }[]
  readonly warnings: readonly string[]
  readonly maskThicknessMm: number | null
}
