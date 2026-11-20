/** 点云屏幕像素下限 */
export const POINT_PIXEL_MIN = 1
/** 点云屏幕像素上限 */
export const POINT_PIXEL_MAX = 10
/** 进入页面时的像素大小 */
export const POINT_PIXEL_DEFAULT = 3

/**
 * 把像素值收进允许范围。
 *
 * @param {number} value - 原始像素
 * @returns {number} 1 到 10 之间的整数
 */
export function clampPointPixelSize(value) {
  const n = Math.round(Number(value))
  if (!Number.isFinite(n)) return POINT_PIXEL_DEFAULT
  return Math.min(POINT_PIXEL_MAX, Math.max(POINT_PIXEL_MIN, n))
}

/**
 * 把点云材质设为固定屏幕像素。
 * 着色器 minSize 默认是 2，必须和 size 一起改，否则 1 像素会被抬高。
 *
 * @param {object|null|undefined} material - Potree 点云材质
 * @param {number} pixels - 目标像素
 * @returns {void}
 */
export function applyPointPixelSize(material, pixels) {
  if (!material) return
  const size = clampPointPixelSize(pixels)
  const fixed = globalThis.Potree?.PointSizeType?.FIXED
  material.minSize = size
  material.size = size
  if (fixed === undefined) return
  material.pointSizeType = fixed
}
