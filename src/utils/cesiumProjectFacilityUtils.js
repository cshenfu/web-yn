/**
 * 项目吊装平台 / 升压站：解析设计数据中的范围面，构建 Cesium 实体。
 * 名称与 getExistTaskData 的 targetName 保持一致，便于气泡窗查工序、跳转点云页预选。
 */
import {
  parseRoadCenterLineFeatures,
  polylinePositionsFromFeature,
} from '@/utils/cesiumRoadCenterLineUtils'

/** 设施类型 → 样式 */
export const FACILITY_STYLES = {
  hoist: {
    color: '#ffb020',
    fillAlpha: 0.35,
    lineWidth: 3,
    labelColor: '#fff1d6',
    labelOutlineColor: '#3a2600',
  },
  substation: {
    color: '#3fb8ff',
    fillAlpha: 0.35,
    lineWidth: 3,
    labelColor: '#dff3ff',
    labelOutlineColor: '#002438',
  },
}

/** 相机距设施小于该距离（米）时显示名称 */
export const FACILITY_LABEL_MAX_DISPLAY_DISTANCE = 15_000

/** 升压站站内道路类型码，总览地图暂不绘制 */
const SUBSTATION_ROAD_TYPE = 4

/** 升压站类型码 → 名称，与后端 SubstationTypeEnum 描述一致 */
const SUBSTATION_TYPE_NAMES = {
  1: '综合楼',
  2: '生产楼',
  3: '附属用房',
  4: '升压站站内道路',
  5: '废弃房间',
  6: '场地平整',
  7: '危废间',
  8: '事故油池',
  9: '主变压器基础',
  10: '无功补偿及设备基础',
  11: '配电设备构筑物',
  12: '户外构架及设备基础',
  13: '围墙',
  14: '绿化',
}

/**
 * 将单个 KML 要素转为设施；面要素绘制为多边形，线要素绘制为折线。
 *
 * @param {'hoist'|'substation'} kind - 设施类型
 * @param {string} name - 设施名称
 * @param {object} feature - KML 要素 { type, name, coordinates }
 * @returns {{kind: string, name: string, geometry: string, positions: Array}|null}
 *   设施，坐标不足时为 null
 */
function featureToFacility(kind, name, feature) {
  const positions = polylinePositionsFromFeature(feature)
  const isPolygon = feature?.type === 'Polygon'
  if (positions.length < (isPolygon ? 3 : 2)) return null
  return { kind, name, geometry: isPolygon ? 'polygon' : 'polyline', positions }
}

/**
 * 从 getHoistPlatformDetail 的 data 解析吊装平台范围面，名称取 KML 要素名（平台编号）。
 *
 * @param {Array<{hoistRange?: string}>|null|undefined} hoistList - 吊装平台设计数据列表
 * @returns {Array<object>} 设施列表
 */
export function extractHoistPlatformFacilities(hoistList) {
  const list = Array.isArray(hoistList)
    ? hoistList
    : (hoistList?.hoistRange != null ? [hoistList] : [])
  const facilities = []
  for (const item of list) {
    parseRoadCenterLineFeatures(item?.hoistRange).forEach((feature) => {
      const name = String(feature?.name ?? '').trim()
      const facility = featureToFacility('hoist', name, feature)
      if (facility) facilities.push(facility)
    })
  }
  return facilities
}

/**
 * 解析单个升压站类型的建筑外墙范围。站内道路暂不绘制。
 *
 * @param {{substationRelaType: number, buildingMainRange?: string}} item
 *   升压站类型设计数据
 * @returns {Array<object>} 设施列表
 */
function extractSubstationTypeFacilities(item) {
  const type = Number(item?.substationRelaType)
  if (type === SUBSTATION_ROAD_TYPE) return []
  const name = String(item?.substationRelaTypeDesc || SUBSTATION_TYPE_NAMES[type] || '').trim()
  if (!name) return []
  return parseRoadCenterLineFeatures(item.buildingMainRange)
    .map((feature) => featureToFacility('substation', name, feature))
    .filter(Boolean)
}

/**
 * 从 getsubstationDetail 的 data 解析升压站各建筑范围。
 *
 * @param {{substationTypes?: Array<object>}|null|undefined} detail - 升压站设计数据
 * @returns {Array<object>} 设施列表
 */
export function extractSubstationFacilities(detail) {
  return (detail?.substationTypes ?? []).flatMap(extractSubstationTypeFacilities)
}

/**
 * 计算设施顶点的经纬度均值，作为名称标签与气泡窗锚点。
 *
 * @param {{positions: Array<{lng: number, lat: number}>}} facility - 设施
 * @returns {{longitude: number, latitude: number}|null} 中心经纬度，无顶点时为 null
 */
export function getFacilityCenterLngLat(facility) {
  const positions = facility?.positions || []
  if (!positions.length) return null
  const sum = positions.reduce((acc, p) => {
    return { lng: acc.lng + p.lng, lat: acc.lat + p.lat }
  }, { lng: 0, lat: 0 })
  return { longitude: sum.lng / positions.length, latitude: sum.lat / positions.length }
}

/**
 * 构建设施名称标签配置。
 *
 * @param {object} CesiumLib - Cesium 命名空间
 * @param {string} name - 设施名称
 * @param {object} style - FACILITY_STYLES 中的样式
 * @returns {object|undefined} label 配置，无名称时为 undefined
 */
function buildFacilityLabelOptions(CesiumLib, name, style) {
  if (!name) return undefined
  return {
    text: name,
    font: '12px "Microsoft YaHei", sans-serif',
    fillColor: CesiumLib.Color.fromCssColorString(style.labelColor),
    outlineColor: CesiumLib.Color.fromCssColorString(style.labelOutlineColor),
    outlineWidth: 3,
    style: CesiumLib.LabelStyle.FILL_AND_OUTLINE,
    horizontalOrigin: CesiumLib.HorizontalOrigin.CENTER,
    verticalOrigin: CesiumLib.VerticalOrigin.CENTER,
    disableDepthTestDistance: Number.POSITIVE_INFINITY,
    distanceDisplayCondition: new CesiumLib.DistanceDisplayCondition(
      0,
      FACILITY_LABEL_MAX_DISPLAY_DISTANCE,
    ),
  }
}

/**
 * 构建设施几何配置：面为贴地填充 + 闭合贴地边线，线为贴地折线。
 *
 * @param {object} CesiumLib - Cesium 命名空间
 * @param {object[]} cartesians - 顶点 Cartesian3 数组
 * @param {string} geometry - polygon | polyline
 * @param {object} style - FACILITY_STYLES 中的样式
 * @returns {object} 含 polygon / polyline 的 Entity 片段
 */
function buildFacilityGeometryOptions(CesiumLib, cartesians, geometry, style) {
  const color = CesiumLib.Color.fromCssColorString(style.color)
  const polyline = {
    positions: geometry === 'polygon' ? [...cartesians, cartesians[0]] : cartesians,
    width: style.lineWidth,
    material: new CesiumLib.ColorMaterialProperty(color),
    clampToGround: true,
    arcType: CesiumLib.ArcType.GEODESIC,
  }
  if (geometry !== 'polygon') return { polyline }
  return {
    polyline,
    polygon: {
      hierarchy: new CesiumLib.PolygonHierarchy(cartesians),
      material: new CesiumLib.ColorMaterialProperty(color.withAlpha(style.fillAlpha)),
      outline: false,
      classificationType: CesiumLib.ClassificationType.TERRAIN,
    },
  }
}

/**
 * 构建单个设施 Entity 配置，名称标签放在顶点中心。
 *
 * @param {object} CesiumLib - Cesium 命名空间
 * @param {{kind: string, name: string, geometry: string, positions: Array}} facility - 设施
 * @returns {object} Entity 配置
 */
export function buildFacilityEntityOptions(CesiumLib, facility) {
  const style = FACILITY_STYLES[facility.kind] || FACILITY_STYLES.hoist
  const cartesians = facility.positions.map((p) => {
    return CesiumLib.Cartesian3.fromDegrees(p.lng, p.lat, 0)
  })
  const center = getFacilityCenterLngLat(facility)
  return {
    name: facility.name,
    position: CesiumLib.Cartesian3.fromDegrees(center.longitude, center.latitude, 0),
    label: buildFacilityLabelOptions(CesiumLib, facility.name, style),
    ...buildFacilityGeometryOptions(CesiumLib, cartesians, facility.geometry, style),
  }
}
