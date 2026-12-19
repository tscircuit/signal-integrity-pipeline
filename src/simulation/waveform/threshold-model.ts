import { ibisLinePrefix } from "./ibis-line-prefix"
import { skipWhitespace } from "./skip-whitespace"
import { tokenEnd } from "./token-end"

/** Find the first section whose initial token is the bound model name. */
export function thresholdModel({
  text,
  model,
}: {
  text: string
  model: string
}): string | undefined {
  const name = model.toLowerCase()
  let header = ibisLinePrefix({ text, prefix: "[model]", from: 0 })
  while (header) {
    const start = skipWhitespace({ text, start: header.end })
    const nextHeader = ibisLinePrefix({ text, prefix: "[model]", from: start })
    const end = nextHeader?.start ?? text.length
    if (
      text
        .slice(
          start,
          Math.min(
            end,
            tokenEnd({
              text,
              start,
            }),
          ),
        )
        .toLowerCase() === name
    )
      return text.slice(start, end)
    header = nextHeader
  }
  return undefined
}
