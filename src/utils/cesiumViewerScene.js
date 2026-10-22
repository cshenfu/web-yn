/**
 * 项目管理 Cesium Viewer 外观：三维椭球、不透明 canvas、无星空/太空底图。
 */

export const PAGE_BG_COLOR = '#f5f7fb'

export const GLOBE_BASE_COLOR = '#1a2332'

export const MIN_ZOOM_DISTANCE = 100

/** 地图初始化固定相机高度，单位米 */
export const DEFAULT_CAMERA_HEIGHT = 11_000_000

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
    requestRenderMode: true,
    maximumRenderTimeChange: Number.POSITIVE_INFINITY,
    contextOptions: {
      webgl: { alpha: false },
    },
  }
}

/**
 * 关闭星空/大气/日月，地球外用页面底色，canvas 不透明。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @returns {void}
 */
export function applyOpaqueGlobeScene(viewer, CesiumLib) {
  viewer.cesiumWidget.creditContainer.style.display = 'none'
  if (viewer.scene.skyAtmosphere) viewer.scene.skyAtmosphere.show = false
  viewer.scene.backgroundColor = CesiumLib.Color.fromCssColorString(PAGE_BG_COLOR)
  if (viewer.scene.fog) viewer.scene.fog.enabled = false
  viewer.scene.globe.enableLighting = false
  viewer.scene.globe.showGroundAtmosphere = false
  viewer.scene.globe.depthTestAgainstTerrain = false
  viewer.scene.globe.baseColor = CesiumLib.Color.fromCssColorString(GLOBE_BASE_COLOR)
  viewer.scene.screenSpaceCameraController.minimumZoomDistance = MIN_ZOOM_DISTANCE
}
