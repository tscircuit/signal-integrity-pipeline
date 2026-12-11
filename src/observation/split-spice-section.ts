import { spiceFieldStarts } from "./spice-field-starts"
import { whitespaceLineEnd } from "./whitespace-line-end"

/** Split on standalone section labels, leaving any line break after each label in the next section. */
export function splitSpiceSection({
  text,
  label,
}: {
  text: string
  label: string
}): string[] {
  const sections: string[] = []
  let sectionStart = 0
  for (const start of spiceFieldStarts({ text, label })) {
    const end = whitespaceLineEnd({ text, start: start + label.length })
    if (end === undefined) continue
    sections.push(text.slice(sectionStart, start))
    sectionStart = end
  }
  sections.push(text.slice(sectionStart))
  return sections
}
