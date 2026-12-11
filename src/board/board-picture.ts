import { getSvgFromGraphicsObject } from "graphics-debug"
import { boardColors } from "./board-picture-shared"
import { boardSvg } from "./board-svg"
import { cameraRect } from "./camera-rect"
import type { BoardPictureInput } from "./picture/board-picture-input"
import { boardPictureView } from "./picture/board-picture-view"
import { svgDimensions } from "./picture/svg-dimensions"
import { planPicture } from "./plan-picture"
import { replaceSvgRoot } from "./replace-svg-root"
import { svgNumber } from "./svg-number"

/** Aligned SVG layers for the board and the stage drawing. */
export interface BoardPicture {
  /** The real board from circuit-to-svg, cropped to the camera and letterboxed. */
  board: string
  /** The stage drawing with a transparent background, pixel-aligned with the board. */
  overlay: string
}

/**
 * The real board under a stage drawing, both cropped to one camera and letterboxed in width × height.
 * `region` zooms into part of the camera; labels keep their on-screen size.
 */
export function boardPicture({
  circuit,
  drawing,
  width,
  height,
  region,
}: BoardPictureInput): BoardPicture {
  const camera = boardPictureView({ circuit, drawing })
  const view = region ?? camera
  const scale = Math.min(
    width / (view.maxX - view.minX),
    height / (view.maxY - view.minY),
  )
  const pictureWidth = (view.maxX - view.minX) * scale
  const pictureHeight = (view.maxY - view.minY) * scale
  const left = (width - pictureWidth) / 2
  const top = (height - pictureHeight) / 2
  const zoom = (view.maxX - view.minX) / (camera.maxX - camera.minX)
  const frame = {
    center: { x: (view.minX + view.maxX) / 2, y: (view.minY + view.maxY) / 2 },
    width: view.maxX - view.minX,
    height: view.maxY - view.minY,
    fill: "none",
    stroke: "none",
    label: "camera",
  }
  const raw = getSvgFromGraphicsObject(
    {
      ...drawing,
      rects: [
        ...(drawing.rects ?? []).filter((rect) => rect.label !== "camera"),
        frame,
      ],
      texts: drawing.texts?.map((text) => ({
        ...text,
        fontSize: (text.fontSize ?? 1) * zoom,
      })),
    },
    { svgWidth: pictureWidth, svgHeight: pictureHeight, backgroundColor: null },
  )
  // Wherever graphics-debug placed the frame, crop the overlay to it: objects outside the camera never move it.
  const rect = cameraRect(raw)
  const [x, y, w, h] = ["x", "y", "width", "height"].map((name) =>
    svgNumber({ tag: rect, name }),
  )
  const unit = w / pictureWidth
  const dimensions = svgDimensions({ width, height })
  const overlayBox = [
    x - left * unit,
    y - top * unit,
    width * unit,
    height * unit,
  ].join(" ")
  const overlay = replaceSvgRoot({
    svg: raw,
    tag: `<svg ${dimensions} viewBox="${overlayBox}">`,
  })
  if (planPicture(drawing)) {
    const background = '<rect width="100%" height="100%" fill="#ffffff"/>'
    return { board: `<svg ${dimensions}>${background}</svg>`, overlay }
  }
  const svg = boardSvg({
    circuit,
    view,
    width: pictureWidth,
    height: pictureHeight,
  })
  let board = svg
  if (svg.startsWith("<svg "))
    board = `<svg x="${left}" y="${top}" ${svg.slice("<svg ".length)}`
  const background = `<rect width="${width}" height="${height}" fill="${boardColors.background}"/>`
  return {
    board: `<svg ${dimensions}>${background}${board}</svg>`,
    overlay,
  }
}

export { boardColors } from "./board-picture-shared"
