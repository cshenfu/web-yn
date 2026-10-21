/**
 * 高斯-克吕格投影反算：平面坐标 (x=北, y=东) → 经纬度
 *
 * 使用说明：
 *  - 默认椭球 CGCS2000，可切换 WGS84 / 西安80 / 北京54
 *  - 推荐直接用 epsg 选项，例如云南地区 EPSG:4543：
 *      projectToLngLat(x, y, { epsg: 4543 })
 *    等价于 { ellipsoid: 'CGCS2000', zone: 34, zoneWidth: 3, centralMeridian: 102 }
 *  - EPSG:4543 的 y 标准带 34 带号前缀；若你的 y 为 648~664km 不含前缀，
 *    代码会自动识别并保留，不会误减。
 *  - 也可手动指定 centralMeridian / zone / zoneWidth
 */

const ELLIPSOIDS = {
  CGCS2000:  { a: 6378137.0, f: 1 / 298.257222101 },
  WGS84:     { a: 6378137.0, f: 1 / 298.257223563 },
  XIAN80:    { a: 6378140.0, f: 1 / 298.257 },
  BEIJING54: { a: 6378245.0, f: 1 / 298.3 },
}

/**
 * 常用 EPSG 预设（CGCS2000 高斯-克吕格 3 度带）
 *   4513~4533：不带带号，CM = 75°E ~ 135°E
 *   4534~4554：带带号，zone 25 ~ 45
 * 例：EPSG:4543 = zone 34, CM 102°E, 带带号
 *     EPSG:4522 = CM 102°E, 不带带号
 */
const EPSG_PRESETS = (() => {
  const map = {}
  for (let i = 0; i <= 20; i++) {
    const zone = 25 + i
    const cm = zone * 3
    // 不带带号
    map[4513 + i] = {
      ellipsoid: 'CGCS2000',
      zoneWidth: 3,
      zone,
      centralMeridian: cm,
      hasZonePrefix: false,
    }
    // 带带号
    map[4534 + i] = {
      ellipsoid: 'CGCS2000',
      zoneWidth: 3,
      zone,
      centralMeridian: cm,
      hasZonePrefix: true,
    }
  }
  return map
})()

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

/**
 * 若 y 确实带指定带号前缀，则去掉；否则原样返回。
 * 例如 zone=34：34648xxxx → 648xxxx；648xxxx → 648xxxx
 */
function stripZonePrefix(y, zone) {
  if (y > 1e6 && Math.floor(y / 1e6) === zone) {
    return y - zone * 1e6
  }
  return y
}

function resolveZoneAndCM(y, options) {
  const { epsg, zone, zoneWidth = 3, centralMeridian } = options
  const preset = epsg != null ? EPSG_PRESETS[epsg] : null

  if (epsg != null && !preset) {
    throw new Error(`[coordinateTransform] 不支持的 EPSG: ${epsg}，请手动传 centralMeridian 或 zone`)
  }

  const effectiveZone  = zone ?? preset?.zone
  const effectiveWidth = preset?.zoneWidth ?? zoneWidth
  const effectiveCM    = centralMeridian ?? preset?.centralMeridian
  const hasPrefix      = preset?.hasZonePrefix ?? false

  // 1. 显式指定带号
  if (effectiveZone != null && effectiveCM == null) {
    const cm = effectiveWidth === 6 ? effectiveZone * 6 - 3 : effectiveZone * 3
    return {
      cm,
      yNoPrefix: hasPrefix ? stripZonePrefix(y, effectiveZone) : y,
    }
  }

  // 2. 显式指定中央子午线（含 0，用于校准）
  if (effectiveCM != null) {
    return {
      cm: effectiveCM,
      yNoPrefix: hasPrefix && effectiveZone != null
        ? stripZonePrefix(y, effectiveZone)
        : y,
    }
  }

  // 3. 自动识别带号（仅在未指定 epsg / CM / zone 时）
  if (y > 1e6) {
    const prefix = Math.floor(y / 1e6)
    if (effectiveWidth === 3 && prefix >= 25 && prefix <= 45) {
      return { cm: prefix * 3, yNoPrefix: y - prefix * 1e6 }
    }
    if (effectiveWidth === 6 && prefix >= 13 && prefix <= 23) {
      return { cm: prefix * 6 - 3, yNoPrefix: y - prefix * 1e6 }
    }
  }

  throw new Error(
    '[coordinateTransform] 无法确定中央子午线：请传入 epsg / centralMeridian 或 zone'
  )
}

/**
 * 单点转换
 * @param {number} x 北坐标（赤道以北，米）
 * @param {number} y 东坐标（米，可能含带号 / 500km 假东偏移）
 * @param {object} options
 *   - epsg: 常用 EPSG 代码，如 4543
 *   - ellipsoid: 'CGCS2000' | 'WGS84' | 'XIAN80' | 'BEIJING54'，默认 'CGCS2000'
 *   - centralMeridian: 中央子午线（度），如 102
 *   - zone: 带号，如 34
 *   - zoneWidth: 3 或 6，默认 3
 *   - falseEasting: 假东偏移，默认 500000
 * @returns {{ lng: number, lat: number }}
 */
export function projectToLngLat(x, y, options = {}) {
  const { epsg, falseEasting = 500000 } = options
  const preset = epsg != null ? EPSG_PRESETS[epsg] : null

  const ellipsoid  = options.ellipsoid ?? preset?.ellipsoid ?? 'CGCS2000'
  const zoneWidth  = preset?.zoneWidth ?? options.zoneWidth ?? 3

  const { cm, yNoPrefix } = resolveZoneAndCM(y, { ...options, zoneWidth })
  const ye  = yNoPrefix - falseEasting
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
  const tf  = tanBf
  const tf2 = tf * tf
  const tf4 = tf2 * tf2
  const ef2 = ep2 * cosBf * cosBf

  const y2  = ye * ye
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
 *   - epsg / ellipsoid / centralMeridian / zone / zoneWidth / falseEasting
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
 *   const lngLatList = resolveElevationResponse(res, { epsg: 4543 })
 */
export function resolveElevationResponse(res, options = {}) {
  const list = Array.isArray(res) ? res : (res?.data ?? [])
  return transformElevationList(list, options)
}

/**
 * 校准中央子午线
 *   const cm = estimateCentralMeridian(x, y, knownLng)
 */
export function estimateCentralMeridian(x, y, knownLng, options = {}) {
  const { lng: delta } = projectToLngLat(x, y, { ...options, centralMeridian: 0, epsg: undefined })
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