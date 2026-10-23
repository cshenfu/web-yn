/**
 * 项目风机点位：解析分页数据中的 fjContent，构建 Cesium 风机图标实体。
 * 图标与尺寸对齐 wh-tf-web 地图风机标注（mapIcon/fengji.png，20×22）。
 */
import fanIconUrl from '@/assets/img/mapIcon/fengji.png'
import {
  resolveFeatureFlyDuration,
  ROAD_CENTER_FLY_PITCH_DEG,
} from '@/utils/cesiumRoadCenterLineUtils'

export const FAN_ICON_WIDTH = 20

export const FAN_ICON_HEIGHT = 22

/** 相机距风机超过该距离（米）时不显示风机，避免全球视角下图标堆叠 */
export const FAN_MAX_DISPLAY_DISTANCE = 300_000

/** 相机距风机小于该距离（米）时显示风机编号 */
export const FAN_LABEL_MAX_DISPLAY_DISTANCE = 15_000

/** 点击风机时相机到风机的距离（米），与单条短路段的最小飞行距离一致 */
export const FAN_FOCUS_RANGE = 650

/**
 * 将单个风机要素解析为点位。
 *
 * @param {object|Array<number>} feature - KML 解析出的要素或 [lng, lat]
 * @returns {{name: string, lng: number, lat: number}|null} 点位，非点要素或坐标无效时为 null
 */
function parseFanFeature(feature) {
  if (!feature) return null
  if (feature.type && feature.type !== 'Point') return null
  const coords = Array.isArray(feature) ? feature : (feature.coordinates ?? feature)
  const lng = Number(Array.isArray(coords) ? coords[0] : (coords.lng ?? coords.longitude))
  const lat = Number(Array.isArray(coords) ? coords[1] : (coords.lat ?? coords.latitude))
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null
  if (Math.abs(lng) > 180 || Math.abs(lat) > 90) return null
  return { name: String(feature.name ?? '').trim(), lng, lat }
}

/**
 * 从 fjContent 字符串或数组解析风机点位。
 *
 * @param {string|Array<object>|null|undefined} fjContent - 接口返回的风机坐标
 * @returns {Array<{name: string, lng: number, lat: number}>} 风机点位，无法解析时为空数组
 */
export function parseProjectFanPoints(fjContent) {
  if (fjContent == null || fjContent === '') return []
  let raw = fjContent
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw)
    } catch {
      return []
    }
  }
  if (!Array.isArray(raw)) raw = raw?.features
  if (!Array.isArray(raw)) return []
  return raw.map(parseFanFeature).filter(Boolean)
}

/**
 * 从项目记录读取风机点位。
 *
 * @param {object|null|undefined} item - 项目数据，含 fjContent
 * @returns {Array<{name: string, lng: number, lat: number}>} 风机点位
 */
export function getProjectFanPoints(item) {
  return parseProjectFanPoints(item?.fjContent)
}

/**
 * 创建地平线可见性判断：点位转到地球背面时返回 false，用于避免图标透过地球显示。
 * 同一相机位置复用遮挡器，避免每个实体每帧重复构建。
 *
 * @param {object} CesiumLib - Cesium 命名空间
 * @param {() => object|null} getViewer - 获取 Viewer
 * @returns {(position: object) => boolean} 传入 Cartesian3，可见时为 true
 */
export function createHorizonVisibilityTester(CesiumLib, getViewer) {
  const lastCameraPosition = new CesiumLib.Cartesian3()
  let occluder = null
  return (position) => {
    const viewer = getViewer()
    if (!viewer || viewer.isDestroyed()) return false
    const cameraPosition = viewer.camera.positionWC
    if (!occluder || !CesiumLib.Cartesian3.equals(cameraPosition, lastCameraPosition)) {
      CesiumLib.Cartesian3.clone(cameraPosition, lastCameraPosition)
      occluder = new CesiumLib.EllipsoidalOccluder(CesiumLib.Ellipsoid.WGS84, cameraPosition)
    }
    return occluder.isPointVisible(position)
  }
}

/**
 * 构建风机编号标签配置。
 *
 * @param {object} CesiumLib - Cesium 命名空间
 * @param {string} name - 风机编号
 * @param {object} showProperty - 地平线可见性 CallbackProperty
 * @returns {object|undefined} label 配置，无编号时为 undefined
 */
function buildFanLabelOptions(CesiumLib, name, showProperty) {
  if (!name) return undefined
  return {
    text: name,
    show: showProperty,
    font: '12px "Microsoft YaHei", sans-serif',
    fillColor: CesiumLib.Color.WHITE,
    outlineColor: CesiumLib.Color.BLACK,
    outlineWidth: 2,
    style: CesiumLib.LabelStyle.FILL_AND_OUTLINE,
    horizontalOrigin: CesiumLib.HorizontalOrigin.CENTER,
    verticalOrigin: CesiumLib.VerticalOrigin.TOP,
    pixelOffset: new CesiumLib.Cartesian2(0, 4),
    disableDepthTestDistance: Number.POSITIVE_INFINITY,
    distanceDisplayCondition: new CesiumLib.DistanceDisplayCondition(
      0,
      FAN_LABEL_MAX_DISPLAY_DISTANCE,
    ),
  }
}

/**
 * 构建单个风机图标 Entity 配置。
 * 图标底边中点锚定在风机坐标上；关闭深度测试避免被地表裁掉，
 * 再用地平线判断隐藏地球背面的风机，防止透底。
 *
 * @param {object} CesiumLib - Cesium 命名空间
 * @param {{name: string, lng: number, lat: number}} point - 风机点位
 * @param {(position: object) => boolean} isVisible - 地平线可见性判断
 * @returns {object} Entity 配置
 */
export function buildFanEntityOptions(CesiumLib, point, isVisible) {
  const position = CesiumLib.Cartesian3.fromDegrees(point.lng, point.lat)
  const show = new CesiumLib.CallbackProperty(() => isVisible(position), false)
  return {
    name: point.name,
    position,
    billboard: {
      image: fanIconUrl,
      width: FAN_ICON_WIDTH,
      height: FAN_ICON_HEIGHT,
      show,
      horizontalOrigin: CesiumLib.HorizontalOrigin.CENTER,
      verticalOrigin: CesiumLib.VerticalOrigin.BOTTOM,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
      scaleByDistance: new CesiumLib.NearFarScalar(1_000, 1.4, FAN_MAX_DISPLAY_DISTANCE, 0.8),
      distanceDisplayCondition: new CesiumLib.DistanceDisplayCondition(
        0,
        FAN_MAX_DISPLAY_DISTANCE,
      ),
    },
    label: buildFanLabelOptions(CesiumLib, point.name, show),
  }
}

/**
 * 飞到单个风机：保持当前朝向，俯角与时长同道路飞行。
 *
 * @param {object} viewer - Cesium.Viewer
 * @param {object} CesiumLib - Cesium 命名空间
 * @param {{lng: number, lat: number}} point - 风机点位
 * @param {{complete?: () => void}} [options] - 飞行结束回调
 * @returns {boolean} 已发起飞行时为 true
 */
export function flyToFanPoint(viewer, CesiumLib, point, options = {}) {
  const lng = Number(point?.lng)
  const lat = Number(point?.lat)
  if (!viewer || !Number.isFinite(lng) || !Number.isFinite(lat)) return false
  const center = CesiumLib.Cartesian3.fromDegrees(lng, lat, 0)
  const heading = Number.isFinite(viewer.camera.heading) ? viewer.camera.heading : 0
  viewer.camera.flyToBoundingSphere(new CesiumLib.BoundingSphere(center, 0), {
    duration: resolveFeatureFlyDuration(viewer, CesiumLib, center),
    offset: new CesiumLib.HeadingPitchRange(
      heading,
      CesiumLib.Math.toRadians(ROAD_CENTER_FLY_PITCH_DEG),
      FAN_FOCUS_RANGE,
    ),
    complete: options.complete,
  })
  return true
}
