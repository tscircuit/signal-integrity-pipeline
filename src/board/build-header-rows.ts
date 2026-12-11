import { estimateTextWidthEms } from "./plan/estimate-text-width-ems"
import { wrapPlanText } from "./plan/wrap-plan-text"
import type { PlanHeaderScene, SizedHeaderRow } from "./plan-header-shared"
import { planColors } from "./plan-visual-types"

/** Wrap the summary and append the legend at a size that fits one row. */
export function buildHeaderRows({
  scene,
  fontSizeMm,
  widthMm,
  legend,
}: {
  scene: PlanHeaderScene
  fontSizeMm: number
  widthMm: number
  legend: readonly string[]
}): SizedHeaderRow[] {
  let titleColor: string = planColors.ink
  if (scene.diagnostic) titleColor = planColors.failure
  const rows = [
    {
      text: scene.title,
      color: titleColor,
      fontSizeMm: fontSizeMm * 1.32,
    },
    {
      text: scene.diagnostic?.text,
      color: planColors.failure,
      fontSizeMm,
      label: scene.diagnostic?.label,
    },
    ...scene.rows.map((row) => ({ ...row, fontSizeMm })),
  ]
  const wrapped = rows.flatMap((row) => {
    if (!row.text) return []
    return wrapPlanText({
      text: row.text,
      maxWidthEms: widthMm / row.fontSizeMm,
    }).map((text) => ({
      ...row,
      text,
    }))
  })
  const legendText = legend.join(" · ")
  if (legendText)
    wrapped.push({
      text: legendText,
      color: planColors.quiet,
      fontSizeMm: Math.min(
        fontSizeMm,
        widthMm / estimateTextWidthEms(legendText),
      ),
    })
  return wrapped
}
