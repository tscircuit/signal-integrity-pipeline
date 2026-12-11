/// <reference path="./stdlib-math.d.ts" />
import sin from "@stdlib/math/base/special/sin/lib/index.js"
import { quadrature, type SampledPanel } from "./cross-section-kernel-shared"
import type { BoundaryPanel } from "./cross-section-types"
import { evaluateHalfSpaceKernel } from "./evaluate-half-space-kernel"
import { evaluateTwoPlaneKernel } from "./evaluate-two-plane-kernel"

/** Panel interactions indexed in boundary matrix order. */
type PanelKernel = (targetIndex: number, sourceIndex: number) => number

/** Precompute panel samples once for the whole two-plane boundary matrix. */
export function createPanelKernel({
  panels,
  planeSpacingMm,
}: {
  panels: BoundaryPanel[]
  planeSpacingMm: number
}): PanelKernel {
  if (!planeSpacingMm)
    return (targetIndex, sourceIndex) =>
      evaluateHalfSpaceKernel({
        targetPanel: panels[targetIndex],
        sourcePanel: panels[sourceIndex],
      })

  const samples: SampledPanel[] = panels.map((panel) => ({
    panel,
    points: quadrature.map(([t, weight]) => {
      const zMm = panel.centerZMm + (t * panel.tangentZ * panel.lengthMm) / 2
      return {
        doubleOffsetXMm: t * panel.tangentX * panel.lengthMm,
        zMm,
        sine: sin((Math.PI * zMm) / planeSpacingMm),
        weight,
      }
    }),
  }))
  return (targetIndex, sourceIndex) =>
    evaluateTwoPlaneKernel({
      target: samples[targetIndex],
      source: samples[sourceIndex],
      planeSpacingMm,
    })
}
