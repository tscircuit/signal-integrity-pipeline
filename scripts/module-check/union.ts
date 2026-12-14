/** Renders string literals as a multi-line TypeScript union body, or `never` when empty. */
export const union = (items: string[]): string => {
  if (!items.length) return "  never"
  // Keep the generated unions in stable groups of six, splitting wide groups for lint.
  const membersPerGroup = 6
  const maxLineLength = 120
  const lines: string[] = []
  for (let index = 0; index < items.length; index += membersPerGroup) {
    let line = ""
    for (const item of items.slice(index, index + membersPerGroup)) {
      const member = `| '${item}'`
      if (line && line.length + member.length + 1 > maxLineLength) {
        lines.push(line)
        line = ""
      }
      if (!line) line = " "
      line += ` ${member}`
    }
    lines.push(line)
  }
  return lines.join("\n")
}
