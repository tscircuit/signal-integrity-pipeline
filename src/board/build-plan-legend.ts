import type {
  PlanLine,
  PlanPolygon,
  PlanVisualScene,
} from "./plan-visual-types"

/** Explain only the symbols that were drawn inside the board window. */
export function buildPlanLegend({
  scene,
  polygons,
  lines,
}: {
  scene: PlanVisualScene
  polygons: readonly PlanPolygon[]
  lines: readonly PlanLine[]
}): string[] {
  const kinds = new Set(polygons.map(({ endpointKind }) => endpointKind))
  const lineMarks = new Set(lines.map(({ mark }) => mark))
  const labels: string[] = []
  if (kinds.has("driver")) labels.push("▶ driver")
  if (kinds.has("receiver")) labels.push("◉ receiver")
  if (kinds.has("ideal") && kinds.has("extraTraceEnd"))
    labels.push("◇ ideal receiver or extra trace end")
  else if (kinds.has("ideal")) labels.push("◇ ideal receiver")
  else if (kinds.has("extraTraceEnd")) labels.push("◇ extra trace end")
  if (polygons.some(({ layer }) => layer === "paths"))
    labels.push("› direction")
  if (polygons.some(({ layer }) => layer === "copper")) labels.push("◎ via")
  if (polygons.some(({ layer }) => layer === "topology"))
    labels.push("~ series part")
  if (lineMarks.has("ideal")) labels.push("-- ideal connection")
  if (lineMarks.has("envelope")) labels.push("▪▪ copper search envelope")
  if (lineMarks.has("missing")) labels.push("-×- incomplete route")
  const hasBypass = lineMarks.has("bypass")
  if (hasBypass) labels.push("-×- bypass")
  if (lineMarks.has("traceFault")) {
    if (hasBypass) labels.push("× bypassed trace")
    else if (scene.traceFaultKind === "loop") labels.push("× trace in loop")
    else if (scene.traceFaultKind === "branch") labels.push("× branched trace")
    else labels.push("× shorted trace")
  }
  return labels
}
