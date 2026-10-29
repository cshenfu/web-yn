/**
 * 项目管理 Cesium Viewer 外观：三维椭球、透明 canvas（太空底图由容器 CSS 背景提供）。
 * 光照、云层、大气辉光等远景特效见 cesiumGlobeEffects。
 */

import { applyGlobeEffects } from '@/utils/cesiumGlobeEffects'

export const GLOBE_BASE_COLOR = '#1a2332'

export const MIN_ZOOM_DISTANCE = 100

/** 地图初始化固定相机高度，单位米 */
export const DEFAULT_CAMERA_HEIGHT = 11_000_000

/** 恢复全景飞行时长，单位秒 */
export const HOME_FLY_DURATION = 1.5

/** zoom 换算的基准高度：zoom 5 对应 5,000,000m，与初始化高度解耦 */
const ZOOM5_HEIGHT_METERS = 5_000_000

export const CITY_VIEW_ZOOM = 10

/**
 * 近似把 2D 地图 zoom 换成相机高度（米）。
 * zoom 5 ≈ 5,000,000m，每增加 1 级缩小约 1.8 倍。
 *
 * @param {number} zoom 近似缩放层级
 * @returns {number} 相机高度，单位米
 */
export function zoomToHeight(zoom) {
  return ZOOM5_HEIGHT_METERS / Math.pow(1.8, zoom - 5)
}

/**
 * 进入系统时的默认相机目的地。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @param {number} lng 经度
 * @param {number} lat 纬度
 * @returns {object} Cartesian3
 */
export function createDefaultHomeDestination(CesiumLib, lng, lat) {
  return CesiumLib.Cartesian3.fromDegrees(lng, lat, DEFAULT_CAMERA_HEIGHT)
}

/**
 * 进入系统时的默认相机参数：固定高度、正北、垂直俯视。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @param {number} lng 经度
 * @param {number} lat 纬度
 * @returns {{destination: object, orientation: object}} flyTo / setView 参数
 */
export function getDefaultHomeCameraOptions(CesiumLib, lng, lat) {
  return {
    destination: createDefaultHomeDestination(CesiumLib, lng, lat),
    orientation: {
      heading: 0,
      pitch: CesiumLib.Math.toRadians(-90),
      roll: 0,
    },
  }
}

/**
 * 立即把相机放到进入系统时的全景视角。
 *
 * @param {object} camera Cesium.Camera
 * @param {object} CesiumLib Cesium 命名空间
 * @param {number} lng 经度
 * @param {number} lat 纬度
 * @returns {void}
 */
export function applyDefaultHomeView(camera, CesiumLib, lng, lat) {
  camera.setView(getDefaultHomeCameraOptions(CesiumLib, lng, lat))
}

/**
 * 飞回进入系统时的全景视角。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @param {number} lng 经度
 * @param {number} lat 纬度
 * @param {{duration?: number, complete?: Function}} [options] 飞行选项
 * @returns {boolean} 已发起飞行时为 true
 */
export function flyToDefaultHomeView(viewer, CesiumLib, lng, lat, options = {}) {
  if (!viewer) return false
  viewer.camera.cancelFlight()
  viewer.camera.flyTo({
    ...getDefaultHomeCameraOptions(CesiumLib, lng, lat),
    duration: options.duration ?? HOME_FLY_DURATION,
    complete: options.complete,
  })
  return true
}

/**
 * 创建项目管理 Viewer 构造参数。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @returns {object} Viewer 构造 options
 */
export function createManageViewerOptions(CesiumLib) {
  return {
    skyBox: false,
    animation: false,
    baseLayerPicker: false,
    fullscreenButton: false,
    geocoder: false,
    homeButton: false,
    infoBox: false,
    sceneModePicker: false,
    selectionIndicator: false,
    timeline: false,
    navigationHelpButton: false,
    navigationInstructionsInitiallyVisible: false,
    shouldAnimate: false,
    baseLayer: false,
    terrainProvider: new CesiumLib.EllipsoidTerrainProvider(),
    // OIT 需要 GPU 支持浮点颜色缓冲和 EXT_float_blend，macOS（Safari / Chrome 的 Metal 后端）
    // 满足条件会启用，Windows / Linux 多数不满足。透明 canvas 下 OIT 会在不透明几何轮廓
    // （地球边缘）压出一条黑色描边，把大气辉光从地表切开，这里统一关掉保证各平台一致。
    // 辉光的外圈观感由 cesiumGlobeEffects 里的自定义混合保证，不依赖 OIT。
    // orderIndependentTranslucency: false, 设置为false后大气层边缘的透明效果降低了，变成了深蓝色
    requestRenderMode: true,
    maximumRenderTimeChange: Number.POSITIVE_INFINITY,
    contextOptions: {
      webgl: { alpha: true },
    },
  }
}

/**
 * 关闭星空/日月，地球外透出容器背景图，并加上光照、云层与大气辉光。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @returns {void}
 */
export function applyOpaqueGlobeScene(viewer, CesiumLib) {
  viewer.cesiumWidget.creditContainer.style.display = 'none'
  hideCelestialDecor(viewer)
  viewer.scene.backgroundColor = CesiumLib.Color.TRANSPARENT.clone()
  if (viewer.scene.fog) viewer.scene.fog.enabled = false
  viewer.scene.globe.depthTestAgainstTerrain = false
  viewer.scene.globe.baseColor = CesiumLib.Color.fromCssColorString(GLOBE_BASE_COLOR)
  viewer.scene.screenSpaceCameraController.minimumZoomDistance = MIN_ZOOM_DISTANCE
  applyGlobeEffects(viewer, CesiumLib)
}

/**
 * 隐藏星空、太阳、月亮和天空大气，背景交给容器 CSS。
 *
 * @param {object} viewer Cesium.Viewer
 * @returns {void}
 */
function hideCelestialDecor(viewer) {
  if (viewer.scene.skyBox) viewer.scene.skyBox.show = false
  if (viewer.scene.sun) viewer.scene.sun.show = false
  if (viewer.scene.moon) viewer.scene.moon.show = false
  if (viewer.scene.skyAtmosphere) viewer.scene.skyAtmosphere.show = false
}
