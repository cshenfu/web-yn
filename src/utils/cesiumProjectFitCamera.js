/**
 * 项目地图相机：正俯视飞到场区外包矩形/中心点。
 */
import {
  computeAreaLngLatBounds,
  getProjectAreaRing,
  PROJECT_FOCUS_DEFAULT_HEIGHT,
  PROJECT_FOCUS_DURATION,
  PROJECT_FOCUS_MIN_HEIGHT,
  PROJECT_FOCUS_SPAN_FACTOR,
} from '@/utils/cesiumProjectAreaUtils'
import { parseProjectLngLat } from '@/utils/cesiumProjectMarkerUtils'

export { PROJECT_FOCUS_DURATION }

/**
 * 收集列表中用于适配相机的经纬度点。
 *
 * @param {object[]} [dataList] 项目数据列表
 * @returns {Array<{lng: number, lat: number}>} 经纬度点
 */
function collectProjectLngLatPoints(dataList) {
  const points = []
  for (const item of dataList || []) {
    const ring = getProjectAreaRing(item)
    if (ring) {
      ring.forEach((p) => points.push(p))
      continue
    }
    const lngLat = parseProjectLngLat(item)
    if (lngLat) {
      points.push({ lng: lngLat.longitude, lat: lngLat.latitude })
    }
  }
  return points
}

/**
 * 按跨度计算正俯视相机高度。
 *
 * @param {number} spanMeters 经纬度包围跨度（米）
 * @param {boolean} [useDefaultHeight=false] 无跨度信息时用默认高度
 * @returns {number} 相机高度（米）
 */
function resolveTopDownHeight(spanMeters, useDefaultHeight = false) {
  if (useDefaultHeight || !Number.isFinite(spanMeters) || spanMeters <= 0) {
    return PROJECT_FOCUS_DEFAULT_HEIGHT
  }
  return Math.max(
    PROJECT_FOCUS_MIN_HEIGHT,
    spanMeters * PROJECT_FOCUS_SPAN_FACTOR,
  )
}

/**
 * 根据经纬度点集生成正俯视适配参数。
 *
 * @param {Array<{lng: number, lat: number}>} points 经纬度点
 * @param {boolean} [useDefaultHeight=false] 单点且无场区时用默认高度
 * @returns {{kind: 'topDown', longitude: number, latitude: number, height: number}|null}
 */
function buildTopDownFitView(points, useDefaultHeight = false) {
  if (!points.length) return null
  let minLng = Infinity
  let maxLng = -Infinity
  let minLat = Infinity
  let maxLat = -Infinity
  points.forEach((p) => {
    minLng = Math.min(minLng, p.lng)
    maxLng = Math.max(maxLng, p.lng)
    minLat = Math.min(minLat, p.lat)
    maxLat = Math.max(maxLat, p.lat)
  })
  const spanMeters = Math.max(maxLng - minLng, maxLat - minLat) * 111000
  return {
    kind: 'topDown',
    longitude: (minLng + maxLng) / 2,
    latitude: (minLat + maxLat) / 2,
    height: resolveTopDownHeight(spanMeters, useDefaultHeight),
  }
}

/**
 * 计算无场区项目的中心点正俯视参数。
 *
 * @param {object|null|undefined} item 项目数据
 * @returns {{kind: 'topDown', longitude: number, latitude: number, height: number}|null}
 */
function computeProjectCenterView(item) {
  const lngLat = parseProjectLngLat(item)
  if (!lngLat) return null
  return {
    kind: 'topDown',
    longitude: lngLat.longitude,
    latitude: lngLat.latitude,
    height: PROJECT_FOCUS_DEFAULT_HEIGHT,
  }
}

/**
 * 将场区外环转为外包矩形。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @param {Array<{lng: number, lat: number}>|null} ring 场区外环
 * @returns {object|null} Cesium.Rectangle，无有效外环时为 null
 */
function computeAreaRectangle(CesiumLib, ring) {
  const bounds = computeAreaLngLatBounds(ring)
  if (!bounds) return null
  return CesiumLib.Rectangle.fromDegrees(
    bounds.minLng,
    bounds.minLat,
    bounds.maxLng,
    bounds.maxLat,
  )
}

/**
 * 按项目列表计算正俯视适配参数。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object[]} [dataList] 项目数据列表
 * @returns {{kind: 'topDown', longitude: number, latitude: number, height: number}|null}
 */
export function computeProjectFitView(CesiumLib, dataList) {
  const points = collectProjectLngLatPoints(dataList)
  const useDefault = points.length === 1 && !getProjectAreaRing(dataList[0])
  return buildTopDownFitView(points, useDefault)
}

/**
 * 飞到正俯视适配视角。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @param {{kind: 'topDown', longitude: number, latitude: number, height: number}} view 适配参数
 * @param {{complete?: () => void, duration?: number}} [options] 飞行选项
 * @returns {void}
 */
function flyToTopDownView(viewer, CesiumLib, view, options = {}) {
  const destination = CesiumLib.Cartesian3.fromDegrees(
    view.longitude,
    view.latitude,
    view.height,
  )
  flyToTopDownDestination(viewer, CesiumLib, destination, options)
}

/**
 * 正俯视飞到目标；destination 为 Rectangle 时由 Cesium 计算刚好铺满视口的高度。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object} destination Cesium.Cartesian3 或 Cesium.Rectangle
 * @param {{complete?: () => void, duration?: number}} [options] 飞行选项
 * @returns {void}
 */
function flyToTopDownDestination(viewer, CesiumLib, destination, options = {}) {
  viewer.camera.flyTo({
    destination,
    orientation: {
      heading: 0,
      pitch: -CesiumLib.Math.PI_OVER_TWO,
      roll: 0,
    },
    duration: options.duration ?? PROJECT_FOCUS_DURATION,
    complete: options.complete,
  })
}

/**
 * 飞到单个项目适配视角：有场区时外包矩形铺满视口，无场区时飞到中心点默认高度。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object|null|undefined} item 项目数据
 * @param {{complete?: () => void}} [options] 飞行结束回调
 * @returns {boolean} 已发起飞行时为 true
 */
export function flyToProjectItemView(viewer, CesiumLib, item, options = {}) {
  if (!viewer) return false
  const rectangle = computeAreaRectangle(CesiumLib, getProjectAreaRing(item))
  if (rectangle) {
    flyToTopDownDestination(viewer, CesiumLib, rectangle, options)
    return true
  }
  const view = computeProjectCenterView(item)
  if (!view) return false
  flyToTopDownView(viewer, CesiumLib, view, options)
  return true
}

/**
 * 按项目列表飞到正俯视适配视角。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object[]} [dataList] 项目数据列表
 * @param {{complete?: () => void}} [options] complete 在飞行结束时回调
 * @returns {boolean} 已发起飞行时为 true
 */
export function flyToProjectFitView(viewer, CesiumLib, dataList, options = {}) {
  const view = computeProjectFitView(CesiumLib, dataList)
  if (!viewer || !view) return false
  flyToTopDownView(viewer, CesiumLib, view, options)
  return true
}
