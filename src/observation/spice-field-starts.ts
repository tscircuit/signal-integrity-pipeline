import { isLineBreak } from "./is-line-break"

/** Find exact labels at the start of any JavaScript line. */
export function* spiceFieldStarts({
  text,
  label,
}: {
  text: string
  label: string
}): Generator<number> {
  for (
    let start = text.indexOf(label);
    start !== -1;
    start = text.indexOf(label, start + label.length)
  ) {
    if (start === 0 || isLineBreak(text[start - 1])) yield start
  }
}
