import { trimVersionBanner } from "./trim-version-banner"

/** Read the first ngspice version line from LF or CRLF probe output. */
export function ngspiceVersion(output: string): string {
  const banner = output
    .replaceAll("\r\n", "\n")
    .split("\n")
    .find((line) => line.toLowerCase().includes("ngspice-"))
  if (banner === undefined) return "version unavailable"
  return trimVersionBanner(banner)
}
