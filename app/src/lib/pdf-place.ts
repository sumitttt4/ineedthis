import type { PDFPage } from "pdf-lib";

/**
 * Where to draw so things read upright on a page as it's displayed, whatever its /Rotate.
 * (u, v) is a point on the displayed page, origin bottom-left, in points.
 */
export function placeOnDisplay(page: PDFPage) {
  const crop = page.getCropBox();
  const rot = ((page.getRotation().angle % 360) + 360) % 360;
  const sideways = rot === 90 || rot === 270;
  const width = sideways ? crop.height : crop.width;
  const height = sideways ? crop.width : crop.height;
  const at = (u: number, v: number) => {
    let x = u, y = v;
    if (rot === 90) [x, y] = [crop.width - v, u];
    else if (rot === 180) [x, y] = [crop.width - u, crop.height - v];
    else if (rot === 270) [x, y] = [v, crop.height - u];
    return { x: crop.x + x, y: crop.y + y };
  };
  return { width, height, at, rotate: rot };
}
