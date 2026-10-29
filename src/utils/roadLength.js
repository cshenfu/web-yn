/**
 * 道路中心线长度计算工具
 *
 * 支持输入（自动识别）：
 *  - JSON 字符串
 *  - Feature 数组（含裸 geometry）
 *  - FeatureCollection / { features } / { lines } / { geometries }
 *  - 单个 Feature / 裸 Geometry
 *
 * 坐标支持两种形态：
 *  - 元组：[lng, lat] 或 [lng, lat, alt]
 *  - 对象：{ lng, lat, alt }（兼容 lon/longitude/x, lat/latitude/y）
 *
 * 输出：水平投影总长度（米）。
 *  - 经纬度坐标 → Haversine 球面距离
 *  - 非经纬度坐标 → 平面欧氏距离（单位按米）
 */

const EARTH_RADIUS = 6371008.8 // 平均地球半径（米）

const toRad = (deg) => (deg * Math.PI) / 180
const isNum = (v) => Number.isFinite(Number(v))

/** 统一坐标点为 [lng, lat]，无法识别返回 null */
const toLngLat = (pt) => {
  if (!pt) return null
  if (Array.isArray(pt)) {
    if (pt.length < 2) return null
    const lng = Number(pt[0])
    const lat = Number(pt[1])
    return isNum(lng) && isNum(lat) ? [lng, lat] : null
  }
  if (typeof pt === 'object') {
    const lng = Number(pt.lng ?? pt.lon ?? pt.longitude ?? pt.x)
    const lat = Number(pt.lat ?? pt.latitude ?? pt.y)
    return isNum(lng) && isNum(lat) ? [lng, lat] : null
  }
  return null
}

/** 判断 [lng, lat] 是否落在经纬度范围 */
const isLngLat = (pt) =>
  Math.abs(pt[0]) <= 180 && Math.abs(pt[1]) <= 90

/** Haversine 球面距离（米） */
const haversine = (a, b) => {
  const lng1 = toRad(a[0]); const lat1 = toRad(a[1])
  const lng2 = toRad(b[0]); const lat2 = toRad(b[1])
  const dLat = lat2 - lat1
  const dLng = lng2 - lng1
  const h = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** 平面欧氏距离（米），仅当坐标明显不是经纬度时使用 */
const euclidean = (a, b) => {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  return Math.sqrt(dx * dx + dy * dy)
}

/** 计算单条坐标数组的长度（米），自动跳过重复点 */
const calcLineLength = (coords) => {
  if (!Array.isArray(coords) || coords.length < 2) return 0
  let total = 0
  let prev = null
  for (const raw of coords) {
    const cur = toLngLat(raw)
    if (!cur) continue
    if (prev) {
      // 相邻重复点跳过（当前数据里很常见）
      if (prev[0] === cur[0] && prev[1] === cur[1]) continue
      total += (isLngLat(prev) && isLngLat(cur))
        ? haversine(prev, cur)
        : euclidean(prev, cur)
    }
    prev = cur
  }
  return total
}

/** 计算单个 geometry 的长度（米） */
const calcGeometryLength = (geometry) => {
  if (!geometry || typeof geometry !== 'object') return 0
  const { type, coordinates, geometries } = geometry

  switch (type) {
    case 'LineString':
      return calcLineLength(coordinates)
    case 'MultiLineString':
      return Array.isArray(coordinates)
        ? coordinates.reduce((s, line) => s + calcLineLength(line), 0)
        : 0
    case 'Polygon':
      return Array.isArray(coordinates)
        ? coordinates.reduce((s, ring) => s + calcLineLength(ring), 0)
        : 0
    case 'MultiPolygon':
      return Array.isArray(coordinates)
        ? coordinates.reduce(
            (s, poly) =>
              s +
              (Array.isArray(poly)
                ? poly.reduce((ss, ring) => ss + calcLineLength(ring), 0)
                : 0),
            0
          )
        : 0
    case 'GeometryCollection':
      return Array.isArray(geometries)
        ? geometries.reduce((s, g) => s + calcGeometryLength(g), 0)
        : 0
    default:
      // 兜底：如果有 coordinates 数组，尝试当 LineString / MultiLineString 处理
      if (Array.isArray(coordinates)) {
        // 判断是 [[num]] 还是 [[[num]]]
        const first = coordinates[0]
        if (Array.isArray(first) && Array.isArray(first[0])) {
          return coordinates.reduce((s, line) => s + calcLineLength(line), 0)
        }
        return calcLineLength(coordinates)
      }
      return 0
  }
}

/** 单个 feature / 裸 geometry 的长度 */
const calcFeatureLength = (feat) => {
  if (!feat || typeof feat !== 'object') return 0
  if (feat.type === 'Feature' && feat.geometry) {
    return calcGeometryLength(feat.geometry)
  }
  // 裸 geometry（当前 KML 解析输出的形态）
  return calcGeometryLength(feat)
}

/**
 * 把各种输入统一成"可计算项"数组。
 *
 * ⚠️ 关键点：{ features, lines } 同时存在时只取 features，
 *    否则同一条线会算两遍。
 */
const normalizeToFeatures = (input) => {
  if (!input) return []
  let data = input

  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch { return [] }
  }

  if (Array.isArray(data)) return data
  if (Array.isArray(data.features)) return data.features   // ← 优先
  if (Array.isArray(data.lines)) return data.lines         // ← 后备
  if (Array.isArray(data.geometries)) return data.geometries
  if (data.type === 'Feature') return [data]
  if (data.type) return [data]
  return []
}

/**
 * 计算道路中心线总长度
 *
 * @param {string|object|array} centerLine 道路中心线数据
 * @param {object} [options]
 * @param {number} [options.precision=2] 返回结果保留的小数位数
 * @returns {number} 中心线长度（米）；无法计算时返回 0
 */
/**
 * 计算道路中心线总长度
 *
 * @param {string|object|array} centerLine 道路中心线数据
 * @param {object} [options]
 * @param {number} [options.precision=2]   结果保留小数位
 * @param {boolean} [options.onlyLines=true] 只统计 LineString / MultiLineString
 * @returns {number} 长度（米）；无法计算返回 0
 */
export const calcCenterLineLength = (centerLine, options = {}) => {
  const { precision = 2, onlyLines = true } = options
  let features = normalizeToFeatures(centerLine)
  if (!features.length) return 0

  if (onlyLines) {
    features = features.filter(f =>
      f && /LineString|MultiLineString/.test(f.type || '')
    )
  }

  let total = 0
  for (const feat of features) {
    total += calcFeatureLength(feat)
  }

  if (!Number.isFinite(total) || total <= 0) return 0
  const factor = 10 ** precision
  return Math.round(total * factor) / factor
}

export default calcCenterLineLength