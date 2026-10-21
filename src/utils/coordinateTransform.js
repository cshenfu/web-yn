/**
 * 高斯-克吕格投影反算：平面坐标 (x=北, y=东) → 经纬度
 *
 * 使用说明：
 *  - 默认椭球 CGCS2000，可按需切换 WGS84 / 西安80 / 北京54
 *  - y 未带带号（已含 500km 假东偏移）；若 y 带 2 位带号会自动识别
 *  - 必须确定中央子午线：
 *      3 度带：中央子午线 = 带号 × 3   （如 35 带 → 105°）
 *      6 度带：中央子午线 = 带号 × 6 - 3（如 20 带 → 117°）
 *    → 你的数据 x≈2617km（纬度≈23.5°N）、y 在 648~664km 区间，判断为 3 度带，
 *      大概率是 34 带（CM=102°）或 35 带（CM=105°），见下方"校准"章节。
 */

const ELLIPSOIDS = {
  CGCS2000:  { a: 6378137.0, f: 1 / 298.257222101 },
  WGS84:     { a: 6378137.0, f: 1 / 298.257223563 },
  XIAN80:    { a: 6378140.0, f: 1 / 298.257 },
  BEIJING54: { a: 6378245.0, f: 1 / 298.3 },
}

const RAD = Math.PI / 180
const DEG = 180 / Math.PI

function buildConstants(e) {
  const { a, f } = e
  const e2  = 2 * f - f * f
  const ep2 = e2 / (1 - e2)
  const e4 = e2 * e2, e6 = e4 * e2, e8 = e6 * e2
  const A0 = 1 + 3 / 4 * e2 + 45 / 64 * e4 + 175 / 256 * e6 + 11025 / 16384 * e8
  const A2 = 3 / 4 * e2 + 15 / 16 * e4 + 525 / 512 * e6 + 2205 / 2048 * e8
  const A4 = 15 / 64 * e4 + 105 / 256 * e6 + 2205 / 4096 * e8
  const A6 = 35 / 512 * e6 + 315 / 2048 * e8
  const A8 = 315 / 16384 * e8
  return { a, e2, ep2, A0, A2, A4, A6, A8 }
}

function resolveZoneAndCM(y, options) {
  const { zone, zoneWidth = 3, centralMeridian } = options
  // 1. 显式指定带号
  if (zone != null) {
    const cm = zoneWidth === 6 ? zone * 6 - 3 : zone * 3
    return { cm, yNoPrefix: y }
  }
  // 2. 显式指定中央子午线（含 0，用于校准）
  if (centralMeridian != null) {
    return { cm: centralMeridian, yNoPrefix: y }
  }
  // 3. 自动识别带号
  if (y > 1e6) {
    const prefix = Math.floor(y / 1e6)
    if (zoneWidth === 3 && prefix >= 25 && prefix <= 45) {
      return { cm: prefix * 3, yNoPrefix: y - prefix * 1e6 }
    }
    if (zoneWidth === 6 && prefix >= 13 && prefix <= 23) {
      return { cm: prefix * 6 - 3, yNoPrefix: y - prefix * 1e6 }
    }
  }
  throw new Error(
    '[coordinateTransform] 无法确定中央子午线：请传入 centralMeridian 或 zone'
  )
}

/**
 * 单点转换
 * @param {number} x 北坐标（赤道以北，米）
 * @param {number} y 东坐标（米，可能含带号/500km 假东偏移）
 * @param {object} options
 *   - ellipsoid: 'CGCS2000' | 'WGS84' | 'XIAN80' | 'BEIJING54'，默认 'CGCS2000'
 *   - centralMeridian: 中央子午线（度），如 105
 *   - zone: 带号，如 35
 *   - zoneWidth: 3 或 6，默认 3
 *   - falseEasting: 假东偏移，默认 500000
 * @returns {{ lng: number, lat: number }}
 */
export function projectToLngLat(x, y, options = {}) {
  const {
    ellipsoid = 'CGCS2000',
    zoneWidth = 3,
    falseEasting = 500000,
  } = options

  const { cm, yNoPrefix } = resolveZoneAndCM(y, { ...options, zoneWidth })
  const ye = yNoPrefix - falseEasting
  const cst = buildConstants(ELLIPSOIDS[ellipsoid] || ELLIPSOIDS.CGCS2000)
  const { a, e2, ep2, A0, A2, A4, A6, A8 } = cst
  const m0 = a * (1 - e2)

  // ── 底点纬度 Bf（迭代）─────────────────────────────
  let Bf = x / (m0 * A0)
  for (let i = 0; i < 15; i++) {
    const s2 = Math.sin(2 * Bf)
    const s4 = Math.sin(4 * Bf)
    const s6 = Math.sin(6 * Bf)
    const s8 = Math.sin(8 * Bf)
    const next =
      (x + m0 * (A2 / 2 * s2 - A4 / 4 * s4 + A6 / 6 * s6 - A8 / 8 * s8)) /
      (m0 * A0)
    if (Math.abs(next - Bf) < 1e-13) { Bf = next; break }
    Bf = next
  }

  const sinBf = Math.sin(Bf)
  const cosBf = Math.cos(Bf)
  const tanBf = Math.tan(Bf)
  const Nf = a / Math.sqrt(1 - e2 * sinBf * sinBf)
  const Mf = a * (1 - e2) / Math.pow(1 - e2 * sinBf * sinBf, 1.5)
  const tf = tanBf
  const tf2 = tf * tf
  const tf4 = tf2 * tf2
  const ef2 = ep2 * cosBf * cosBf

  const y2 = ye * ye
  const ye3 = ye * y2
  const ye5 = ye3 * y2
  const ye6 = ye3 * ye3

  // ── 纬度 ──────────────────────────────────────────
  const B =
    Bf
    - (tf * y2) / (2 * Mf * Nf)
    + (tf * (5 + 3 * tf2 + ef2 - 9 * ef2 * tf2) * y2 * y2) / (24 * Mf * Math.pow(Nf, 3))
    - (tf * (61 + 90 * tf2 + 45 * tf4) * ye6) / (720 * Mf * Math.pow(Nf, 5))

  // ── 经度差 ────────────────────────────────────────
  const l =
    ye / (Nf * cosBf)
    - ((1 + 2 * tf2 + ef2) * ye3) / (6 * Math.pow(Nf, 3) * cosBf)
    + ((5 + 28 * tf2 + 24 * tf4 + 6 * ef2 + 8 * ef2 * tf2) * ye5) /
      (120 * Math.pow(Nf, 5) * cosBf)

  return {
    lng: +(cm + l * DEG).toFixed(8),
    lat: +(B * DEG).toFixed(8),
  }
}

/**
 * 批量转换：保留原字段，经纬度写回 xcoordinate / ycoordinate
 *
 * @param {Array} list 原始数据 [{ roadName, stakeNumber, designElevation, xcoordinate, ycoordinate }]
 * @param {object} options
 *   - ellipsoid / centralMeridian / zone / zoneWidth / falseEasting 同 projectToLngLat
 *   - lngField: 经度写回哪个字段，默认 'xcoordinate'
 *   - latField: 纬度写回哪个字段，默认 'ycoordinate'
 *   - keepOriginal: 是否额外保留原始平面坐标到 originalX / originalY，默认 false
 */
export function transformElevationList(list, options = {}) {
  if (!Array.isArray(list)) return []

  const {
    lngField = 'xcoordinate',
    latField = 'ycoordinate',
    keepOriginal = false,
  } = options

  return list.map((item) => {
    // 用原始平面坐标转换（此时 item 还未被覆盖）
    const { lng, lat } = projectToLngLat(
      Number(item.xcoordinate),
      Number(item.ycoordinate),
      options
    )

    const out = { ...item }
    if (keepOriginal) {
      out.originalX = item.xcoordinate
      out.originalY = item.ycoordinate
    }
    out[lngField] = lng
    out[latField] = lat
    return out
  })
}

/**
 * 便捷：直接吃 elevationFile 的返回值
 *   const res = await api.elevationFile(file)
 *   const lngLatList = resolveElevationResponse(res, { centralMeridian: 105 })
 */
export function resolveElevationResponse(res, options = {}) {
  const list = Array.isArray(res) ? res : (res?.data ?? [])
  return transformElevationList(list, options)
}

/**
 * 校准中央子午线
 * 传入一个"已知经纬度"的点（比如 KML 中心线上第一个点的 lng），反推 CM
 *   const cm = estimateCentralMeridian(x, y, knownLng)
 */
export function estimateCentralMeridian(x, y, knownLng, options = {}) {
  const { lng: delta } = projectToLngLat(x, y, { ...options, centralMeridian: 0 })
  return +(knownLng - delta).toFixed(3)
}

/**
 * 可选：输出 KML 坐标串（[经度,纬度,高程]）
 */
export function toKmlCoordinates(list, options = {}) {
  return transformElevationList(list, options)
    .map((p) => `${p.lng},${p.lat},${p.designElevation ?? 0}`)
    .join(' ')
}