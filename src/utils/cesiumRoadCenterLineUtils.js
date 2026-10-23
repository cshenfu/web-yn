/**
 * 道路中心线：解析 getRoadDetail 返回的 roadCenterLine，供 Cesium 绘制。
 * 折线样式对齐 wh-tl-web KML road 图层。
 */

export const ROAD_CENTER_LINE_STYLE = {
  lineColor: '#34f934',
  lineAlpha: 1,
  lineWidth: 4,
  labelColor: '#d6ffdc',
  labelOutlineColor: '#04240c',
}

/**
 * 将单个坐标点规范为 { lng, lat, alt }。
 *
 * @param {object|Array<number>} point - 坐标点
 * @returns {{lng: number, lat: number, alt: number}|null} 规范点，无效时为 null
 */
function normalizeRoadPoint(point) {
  if (!point) return null
  if (Array.isArray(point)) {
    const lng = Number(point[0])
    const lat = Number(point[1])
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null
    return { lng, lat, alt: Number(point[2]) || 0 }
  }
  const lng = Number(point.lng ?? point.longitude)
  const lat = Number(point.lat ?? point.latitude)
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null
  return { lng, lat, alt: Number(point.alt ?? point.height) || 0 }
}

/**
 * 将坐标列表规范为点数组。
 *
 * @param {Array<object|Array<number>>|object|null|undefined} coords - 原始坐标
 * @returns {Array<{lng: number, lat: number, alt: number}>} 点列表
 */
function normalizeRoadCoordList(coords) {
  if (!coords) return []
  if (normalizeRoadPoint(coords) && !Array.isArray(coords)) {
    return [normalizeRoadPoint(coords)]
  }
  if (!Array.isArray(coords)) return []
  if (coords.length && Array.isArray(coords[0]) && typeof coords[0][0] === 'number') {
    return coords.map(normalizeRoadPoint).filter(Boolean)
  }
  return coords.map(normalizeRoadPoint).filter(Boolean)
}

/**
 * 解析 roadCenterLine 字符串或数组为要素列表。
 *
 * @param {string|Array<object>|null|undefined} roadCenterLine - 接口字段
 * @returns {Array<object>} KML / RoadCenterLineDTO 要素数组
 */
export function parseRoadCenterLineFeatures(roadCenterLine) {
  if (roadCenterLine == null || roadCenterLine === '') return []
  let raw = roadCenterLine
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw)
    } catch {
      return []
    }
  }
  return Array.isArray(raw) ? raw : []
}

/**
 * 从单个要素提取道路折线顶点（至少 2 个点）。
 *
 * @param {object} feature - 中心线要素
 * @returns {Array<{lng: number, lat: number, alt: number}>} 折线顶点
 */
export function polylinePositionsFromFeature(feature) {
  if (!feature) return []
  const type = feature.type
  const coords = feature.coordinates
  if (type === 'Point') return []
  if (type === 'Polygon') {
    const ring = normalizeRoadCoordList(coords)
    return ring.length >= 2 ? ring : []
  }
  const list = normalizeRoadCoordList(coords)
  return list.length >= 2 ? list : []
}

/**
 * 从 roadCenterLine 解析出可绘制的折线列表。
 *
 * @param {string|Array<object>|null|undefined} roadCenterLine - 中心线 JSON
 * @param {{roadType?: *, roadTypeDesc?: string}} [meta] - 道路类型元数据
 * @returns {Array<{name: string, roadType: *, roadTypeDesc: string, positions: Array}>}
 */
export function extractPolylinesFromCenterLine(roadCenterLine, meta = {}) {
  const features = parseRoadCenterLineFeatures(roadCenterLine)
  const lines = []
  features.forEach((feature, index) => {
    const positions = polylinePositionsFromFeature(feature)
    if (positions.length < 2) return
    const name = String(
      feature.properties?.name || feature.name || `路段${index + 1}`,
    ).trim()
    lines.push({
      name,
      roadType: meta.roadType,
      roadTypeDesc: meta.roadTypeDesc || '',
      positions,
    })
  })
  return lines
}

/**
 * 从 getRoadDetail 的 data 汇总全部道路中心线。
 *
 * @param {object|null|undefined} roadDetail - getRoadDetail 返回的 data
 * @returns {Array<{name: string, roadType: *, roadTypeDesc: string, positions: Array}>}
 */
export function extractPolylinesFromRoadDetail(roadDetail) {
  const lines = []
  for (const rt of roadDetail?.roadTypes ?? []) {
    const chunk = extractPolylinesFromCenterLine(rt.roadCenterLine, {
      roadType: rt.roadType,
      roadTypeDesc: rt.roadTypeDesc,
    })
    lines.push(...chunk)
  }
  return lines
}

/**
 * 收集折线列表中的经纬度点，用于相机适配。
 *
 * @param {Array<{positions: Array<{lng: number, lat: number}>}>} lines - 折线列表
 * @returns {Array<{lng: number, lat: number}>} 经纬度点
 */
export function collectRoadLineLngLatPoints(lines) {
  const points = []
  for (const line of lines || []) {
    for (const p of line.positions || []) {
      points.push({ lng: p.lng, lat: p.lat })
    }
  }
  return points
}

/** 道路中心线相机飞行时长（秒），对齐 wh-tl-web flyToFeature */
export const ROAD_CENTER_FLY_DURATION = 1.2

/** 道路中心线相机俯仰角（度） */
export const ROAD_CENTER_FLY_PITCH_DEG = -30

/**
 * 飞到道路折线范围（60° 俯视、保持当前 heading）。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @param {Array<{positions: Array<{lng: number, lat: number}>}>} lines 折线列表
 * @param {{complete?: () => void}} [options] 飞行结束回调
 * @returns {boolean} 已发起飞行时为 true
 */
export function flyToRoadPolylines(viewer, CesiumLib, lines, options = {}) {
  const points = collectRoadLineLngLatPoints(lines)
  if (!viewer || !points.length) return false
  const positions = points.map((p) => {
    return CesiumLib.Cartesian3.fromDegrees(p.lng, p.lat, 0)
  })
  const sphere = CesiumLib.BoundingSphere.fromPoints(positions)
  const range = Math.min(2500, Math.max(650, sphere.radius * 3.2))
  const heading = Number.isFinite(viewer.camera.heading) ? viewer.camera.heading : 0
  viewer.camera.flyToBoundingSphere(sphere, {
    duration: ROAD_CENTER_FLY_DURATION,
    offset: new CesiumLib.HeadingPitchRange(
      heading,
      CesiumLib.Math.toRadians(ROAD_CENTER_FLY_PITCH_DEG),
      range,
    ),
    complete: options.complete,
  })
  return true
}
