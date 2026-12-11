/** Find the camera rect emitted by graphics-debug. */
export function cameraRect(svg: string): string {
  let start = svg.indexOf("<rect")
  while (start >= 0) {
    const end = svg.indexOf(">", start)
    if (end < 0) break
    const rect = svg.slice(start, end + 1)
    if (rect.includes('data-label="camera"')) return rect
    start = svg.indexOf("<rect", end + 1)
  }
  throw new TypeError("Missing SVG camera rect")
}
