/**
 * 项目场区范围：解析分页/详情中的 areaContent，供 Cesium 绘制与相机适配。
 * 展示样式对齐 wh-tl-web 场区 KML（fw）图层。
 */

/** 场区面填充色（wh-tl-web KML fw.polygonColor） */
export const PROJECT_AREA_FILL_COLOR = '#3ec8e8'

/** 场区面填充透明度 */
export const PROJECT_AREA_FILL_ALPHA = 0.15

/** 场区边线色 */
export const PROJECT_AREA_OUTLINE_COLOR = '#3ec8e8'

/** 场区边线宽度（像素） */
export const PROJECT_AREA_OUTLINE_WIDTH = 2

/** 无场区范围时，飞到项目中心点的默认高度（米，对齐 openProject） */
export const PROJECT_FOCUS_DEFAULT_HEIGHT = 42000

/** 有场区范围时，按跨度计算高度的下限（米） */
export const PROJECT_FOCUS_MIN_HEIGHT = 3000

/** 场区跨度换算相机高度的系数（对齐 focusKmlRegion） */
export const PROJECT_FOCUS_SPAN_FACTOR = 2.5

/** 飞到项目的动画时长（秒，对齐 openProject） */
export const PROJECT_FOCUS_DURATION = 1.6

/**
 * 将单个顶点解析为 { lng, lat }。
 *
 * @param {object|Array<number>} point - 顶点对象或 [lng, lat]
 * @returns {{lng: number, lat: number}|null} 经纬度，无效时为 null
 */
function parseAreaVertex(point) {
  if (!point) return null
  if (Array.isArray(point)) {
    const lng = Number(point[0])
    const lat = Number(point[1])
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null
    return { lng, lat }
  }
  const lng = Number(point.lng ?? point.longitude)
  const lat = Number(point.lat ?? point.latitude)
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null
  return { lng, lat }
}

/**
 * 从 areaContent 字符串或数组解析场区外环顶点。
 *
 * @param {string|Array<object|Array<number>>|null|undefined} areaContent - 接口返回的场区坐标串
 * @returns {Array<{lng: number, lat: number}>|null} 至少 3 个顶点时返回外环，否则 null
 */
export function parseProjectAreaRing(areaContent) {
  if (areaContent == null || areaContent === '') return null
  let raw = areaContent
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw)
    } catch {
      return null
    }
  }
  if (!Array.isArray(raw) || raw.length < 3) return null
  const ring = raw.map(parseAreaVertex).filter(Boolean)
  return ring.length >= 3 ? ring : null
}

/**
 * 从项目记录读取场区外环。
 *
 * @param {object|null|undefined} item - 项目数据，含 areaContent
 * @returns {Array<{lng: number, lat: number}>|null} 外环顶点
 */
export function getProjectAreaRing(item) {
  return parseProjectAreaRing(item?.areaContent)
}

/**
 * 将外环转为 Cesium 用的 [lng, lat] 对数组。
 *
 * @param {Array<{lng: number, lat: number}>} ring - 外环顶点
 * @returns {Array<[number, number]>} 坐标对列表
 */
export function projectAreaRingToCoordPairs(ring) {
  return ring.map((p) => [p.lng, p.lat])
}

/**
 * 计算外环经纬度包围盒与跨度（米）。
 *
 * @param {Array<{lng: number, lat: number}>} ring - 外环顶点
 * @returns {{
 *   minLng: number,
 *   maxLng: number,
 *   minLat: number,
 *   maxLat: number,
 *   centerLng: number,
 *   centerLat: number,
 *   spanMeters: number,
 * }|null} 包围信息，无有效顶点时为 null
 */
export function computeAreaLngLatBounds(ring) {
  if (!ring?.length) return null
  let minLng = Infinity
  let maxLng = -Infinity
  let minLat = Infinity
  let maxLat = -Infinity
  ring.forEach((p) => {
    minLng = Math.min(minLng, p.lng)
    maxLng = Math.max(maxLng, p.lng)
    minLat = Math.min(minLat, p.lat)
    maxLat = Math.max(maxLat, p.lat)
  })
  if (!Number.isFinite(minLng)) return null
  const spanMeters = Math.max(maxLng - minLng, maxLat - minLat) * 111000
  return {
    minLng,
    maxLng,
    minLat,
    maxLat,
    centerLng: (minLng + maxLng) / 2,
    centerLat: (minLat + maxLat) / 2,
    spanMeters,
  }
}
