import { skipWhitespace } from "./skip-whitespace"
import { skipWord } from "./skip-word"

/** Read one whitespace-delimited field at a time from declarations or samples. */
export function spiceFieldReader(text: string): () => string | undefined {
  let end = 0
  return () => {
    const start = skipWhitespace({ text, start: end })
    if (start === text.length) return undefined
    end = skipWord({ text, start })
    return text.slice(start, end)
  }
}
