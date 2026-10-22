/**
 * 按项目点计算并飞到适配相机：单点用市级高度，多点用包围球。
 * 初始化不会自动调用，需要时主动 flyToProjectFitView 即可。
 */
import { parseProjectLngLat } from '@/utils/cesiumProjectMarkerUtils'
import { CITY_VIEW_ZOOM, zoomToHeight } from '@/utils/cesiumViewerScene'

export const PROJECT_FIT_MIN_RANGE = 200000

export const PROJECT_FIT_RADIUS_FACTOR = 2.5

export const PROJECT_FIT_DURATION = 1.5

export const PROJECT_FIT_PITCH_DEG = -45

/**
 * 把项目列表转成可用于包围球计算的世界坐标。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object[]} [dataList] 项目数据列表
 * @returns {object[]} Cartesian3 数组
 */
export function collectProjectPositions(CesiumLib, dataList) {
  return (dataList || [])
    .map((item) => parseProjectLngLat(item))
    .filter(Boolean)
    .map((lngLat) => {
      return CesiumLib.Cartesian3.fromDegrees(lngLat.longitude, lngLat.latitude)
    })
}

/**
 * 按项目点计算相机适配参数。
 * 单点返回市级经纬度和高度；多点返回包围球与观察距离。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object[]} [dataList] 项目数据列表
 * @returns {object|null} {kind:'city',...} 或 {kind:'bounds',...}，无坐标时为 null
 */
export function computeProjectFitView(CesiumLib, dataList) {
  const positions = collectProjectPositions(CesiumLib, dataList)
  if (!positions.length) return null
  if (positions.length === 1) return buildCityFitView(CesiumLib, positions[0])
  return buildBoundsFitView(CesiumLib, positions)
}

/**
 * 按项目区域飞到适配视角。无有效坐标时不动作。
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
  if (view.kind === 'city') {
    flyToCityFitView(viewer, CesiumLib, view, options.complete)
    return true
  }
  flyToBoundsFitView(viewer, CesiumLib, view, options.complete)
  return true
}

/**
 * 单点时用市级高度作为适配结果。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object} position Cartesian3
 * @returns {object} kind 为 city 的适配参数
 */
function buildCityFitView(CesiumLib, position) {
  const carto = CesiumLib.Cartographic.fromCartesian(position)
  return {
    kind: 'city',
    longitude: CesiumLib.Math.toDegrees(carto.longitude),
    latitude: CesiumLib.Math.toDegrees(carto.latitude),
    height: zoomToHeight(CITY_VIEW_ZOOM),
  }
}

/**
 * 多点时用包围球半径换算观察距离。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object[]} positions Cartesian3 数组
 * @returns {object} kind 为 bounds 的适配参数
 */
function buildBoundsFitView(CesiumLib, positions) {
  const sphere = CesiumLib.BoundingSphere.fromPoints(positions)
  const range = Math.max(
    sphere.radius * PROJECT_FIT_RADIUS_FACTOR,
    PROJECT_FIT_MIN_RANGE,
  )
  return { kind: 'bounds', sphere, range }
}

/**
 * 飞到单点市级视角。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @param {{longitude: number, latitude: number, height: number}} view 单点适配参数
 * @param {(() => void)|undefined} complete 飞行结束回调
 * @returns {void}
 */
function flyToCityFitView(viewer, CesiumLib, view, complete) {
  viewer.camera.flyTo({
    destination: CesiumLib.Cartesian3.fromDegrees(
      view.longitude,
      view.latitude,
      view.height,
    ),
    duration: PROJECT_FIT_DURATION,
    complete,
  })
}

/**
 * 飞到多点包围球视角。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @param {{sphere: object, range: number}} view 包围球适配参数
 * @param {(() => void)|undefined} complete 飞行结束回调
 * @returns {void}
 */
function flyToBoundsFitView(viewer, CesiumLib, view, complete) {
  viewer.camera.flyToBoundingSphere(view.sphere, {
    duration: PROJECT_FIT_DURATION,
    offset: new CesiumLib.HeadingPitchRange(
      0,
      CesiumLib.Math.toRadians(PROJECT_FIT_PITCH_DEG),
      view.range,
    ),
    complete,
  })
}
