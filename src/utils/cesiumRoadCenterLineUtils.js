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
  if (Array.isArray(raw)) return raw
  return raw && typeof raw === 'object' ? [raw] : []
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

/** 近距离飞行时长（秒），对齐 wh-tl-web flyToFeature */
export const FEATURE_FLY_MIN_DURATION = 1.2

/** 远距离飞行时长上限（秒） */
export const FEATURE_FLY_MAX_DURATION = 2.5

/** 相机到目标不超过该距离（米）时用最短时长，覆盖 wh-tl-web 进项目后的 42km 视角 */
const FEATURE_FLY_NEAR_DISTANCE = 50_000

/** 相机到目标达到该距离（米）时用最长时长 */
const FEATURE_FLY_FAR_DISTANCE = 300_000

/** 道路中心线相机俯仰角（度） */
export const ROAD_CENTER_FLY_PITCH_DEG = -30

/**
 * 按相机到目标的距离计算飞行时长，距离按对数插值，远处飞得久一些，避免看起来一闪而过。
 * Cesium 缺省时长在 1000km 内恒为 3 秒，不随距离变化，所以自行计算。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object} target 目标中心 Cesium.Cartesian3
 * @returns {number} 飞行时长（秒）
 */
export function resolveFeatureFlyDuration(viewer, CesiumLib, target) {
  const distance = CesiumLib.Cartesian3.distance(viewer.camera.positionWC, target)
  const ratio = Math.log(distance / FEATURE_FLY_NEAR_DISTANCE)
    / Math.log(FEATURE_FLY_FAR_DISTANCE / FEATURE_FLY_NEAR_DISTANCE)
  const t = CesiumLib.Math.clamp(Number.isFinite(ratio) ? ratio : 0, 0, 1)
  return CesiumLib.Math.lerp(FEATURE_FLY_MIN_DURATION, FEATURE_FLY_MAX_DURATION, t)
}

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
    duration: resolveFeatureFlyDuration(viewer, CesiumLib, sphere.center),
    offset: new CesiumLib.HeadingPitchRange(
      heading,
      CesiumLib.Math.toRadians(ROAD_CENTER_FLY_PITCH_DEG),
      range,
    ),
    complete: options.complete,
  })
  return true
}

/**
 * 求屏幕点到折线最近处对应的三维点，避免远距离线宽把锚点打偏。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object[]} positions 折线 Cartesian3 数组
 * @param {object} screen Cesium.Cartesian2 画布点击坐标
 * @returns {object|null} 折线上的 Cartesian3，所有线段都无法投到屏幕时为 null
 */
function closestPolylinePointToScreen(viewer, CesiumLib, positions, screen) {
  const { scene } = viewer
  let best = null
  let bestDist = Number.POSITIVE_INFINITY
  for (let i = 1; i < positions.length; i += 1) {
    const sa = scene.cartesianToCanvasCoordinates(positions[i - 1])
    const sb = scene.cartesianToCanvasCoordinates(positions[i])
    if (!sa || !sb) continue
    const dx = sb.x - sa.x
    const dy = sb.y - sa.y
    const len2 = dx * dx + dy * dy
    const t = len2 > 0
      ? CesiumLib.Math.clamp(((screen.x - sa.x) * dx + (screen.y - sa.y) * dy) / len2, 0, 1)
      : 0
    const dist = (sa.x + dx * t - screen.x) ** 2 + (sa.y + dy * t - screen.y) ** 2
    if (dist < bestDist) {
      bestDist = dist
      best = CesiumLib.Cartesian3.lerp(
        positions[i - 1], positions[i], t, new CesiumLib.Cartesian3(),
      )
    }
  }
  return best
}

/**
 * 取道路气泡窗锚点：钉在折线上距点击处最近的位置，屏幕投影失败时退回折线中点。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @param {{positions: Array<{lng: number, lat: number}>}} line 道路折线
 * @param {object} screen Cesium.Cartesian2 画布点击坐标
 * @returns {{longitude: number, latitude: number}|null} 锚点经纬度（度），折线无效时为 null
 */
export function pickRoadPolylineAnchor(viewer, CesiumLib, line, screen) {
  const positions = (line?.positions || []).map((p) => {
    return CesiumLib.Cartesian3.fromDegrees(p.lng, p.lat, 0)
  })
  if (!viewer || !positions.length) return null
  const point = closestPolylinePointToScreen(viewer, CesiumLib, positions, screen)
    || positions[Math.floor(positions.length / 2)]
  const carto = CesiumLib.Cartographic.fromCartesian(point)
  return {
    longitude: CesiumLib.Math.toDegrees(carto.longitude),
    latitude: CesiumLib.Math.toDegrees(carto.latitude),
  }
}
