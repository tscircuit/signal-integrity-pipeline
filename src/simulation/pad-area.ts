import type { PcbSmtPad } from "circuit-json"

/** Actual pad copper area; unsupported custom polygons fail instead of disappearing. */
export function padArea(pad: Readonly<PcbSmtPad>): number {
  const { pcb_smtpad_id: padId, shape } = pad
  if (pad.shape === "circle") return Math.PI * pad.radius ** 2
  if (pad.shape === "rect" || pad.shape === "rotated_rect")
    return pad.width * pad.height
  // A pill is a rounded rectangle; rotation does not change its area.
  if (pad.shape === "pill" || pad.shape === "rotated_pill")
    return pad.width * pad.height - (4 - Math.PI) * pad.radius ** 2
  if (pad.shape === "polygon")
    return (
      Math.abs(
        pad.points.reduce((sum, p, i) => {
          const next = pad.points[(i + 1) % pad.points.length]
          return sum + p.x * next.y - next.x * p.y
        }, 0),
      ) / 2
    )
  throw new Error(`${padId}: unsupported ${shape} pad area`)
}
