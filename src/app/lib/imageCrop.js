// Pure geometry for the 16:10 product-thumbnail crop. The crop lives in image pixels
// (centre + zoom), so the on-screen frame size never changes what gets cropped.
export const CROP_RATIO = 16 / 10;
export const CROP_OUTPUT_WIDTH = 1280;
export const CROP_MAX_ZOOM = 4;
// Animated GIF and SVG would lose animation or vectors on a canvas, so they upload untouched.
const CROPPABLE = ['image/jpeg', 'image/png', 'image/webp'];

export const isCroppable = file => !!file && CROPPABLE.includes(file.type);
export const hasCropRatio = (width, height) => width > 0 && height > 0 && Math.abs(width / height - CROP_RATIO) / CROP_RATIO < 0.01;

/** Crop size in image pixels: the largest 16:10 box at zoom 1, smaller as zoom grows. */
export function cropSize(imgW, imgH, zoom) {
  const w = Math.min(imgW, CROP_RATIO * imgH) / zoom;
  return { w, h: w / CROP_RATIO };
}

/** Keep the crop box inside the image. */
export function clampCenter({ x, y }, imgW, imgH, zoom) {
  const { w, h } = cropSize(imgW, imgH, zoom);
  return { x: Math.min(imgW - w / 2, Math.max(w / 2, x)), y: Math.min(imgH - h / 2, Math.max(h / 2, y)) };
}

/** Source rectangle in image pixels. */
export function sourceRect(center, imgW, imgH, zoom) {
  const { w, h } = cropSize(imgW, imgH, zoom);
  const c = clampCenter(center, imgW, imgH, zoom);
  return { sx: c.x - w / 2, sy: c.y - h / 2, sw: w, sh: h };
}

/** Output size: 1280×800, or the crop's own size when the source is smaller (never upscale). */
export function outputSize(sw) {
  const width = Math.max(1, Math.round(Math.min(CROP_OUTPUT_WIDTH, sw)));
  return { width, height: Math.max(1, Math.round(width / CROP_RATIO)) };
}
