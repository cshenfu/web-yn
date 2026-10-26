<template>
  <div class="cesium-map-container" :style="{ height: mapHeight }">
    <div ref="viewerContainer" class="cesium-viewer-inner"></div>
    <slot></slot>
  </div>
</template>

<script setup>
/**
 * 项目管理共享 Cesium 地图：高清影像底图、项目标记、地球自转。
 * 左键平移、右键旋转、滚轮缩放；无星空、无太空底图，地球外缘发光并覆白云。
 */
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  shallowRef,
  watch,
  ref,
} from 'vue'
import * as Cesium from 'cesium'
import 'cesium/Build/Cesium/Widgets/widgets.css'
import { tdKeyList } from '@/assets/js/static'
import { createBaseImageryLayers } from '@/utils/mapLayers'
import { applyLeftPanRightRotate } from '@/utils/cesiumCameraMouseUtils'
import {
  AUTO_ROTATE_SPEED_DEG,
  bindAutoRotatePointerEvents,
  startGlobeRotateLoop,
} from '@/utils/cesiumGlobeRotate'
import {
  getProjectAreaRing,
  PROJECT_AREA_FILL_ALPHA,
  PROJECT_AREA_FILL_COLOR,
  PROJECT_AREA_OUTLINE_COLOR,
  PROJECT_AREA_OUTLINE_WIDTH,
  projectAreaRingToCoordPairs,
} from '@/utils/cesiumProjectAreaUtils'
import { flyToProjectFitView, flyToProjectItemView } from '@/utils/cesiumProjectFitCamera'
import {
  flyToRoadPolylines,
  pickRoadPolylineAnchor,
  ROAD_CENTER_LINE_STYLE,
} from '@/utils/cesiumRoadCenterLineUtils'
import {
  getProjectPinIconUrl,
  parseProjectLngLat,
  resolveProjectStatus,
} from '@/utils/cesiumProjectMarkerUtils'
import {
  buildFanEntityOptions,
  createHorizonVisibilityTester,
  flyToFanPoint,
  getProjectFanPoints,
} from '@/utils/cesiumProjectFanUtils'
import {
  buildFacilityEntityOptions,
  getFacilityCenterLngLat,
} from '@/utils/cesiumProjectFacilityUtils'
import { driftGlobeClouds } from '@/utils/cesiumGlobeEffects'
import {
  DEFAULT_CAMERA_HEIGHT,
  applyOpaqueGlobeScene,
  createManageViewerOptions,
} from '@/utils/cesiumViewerScene'
import { createCesiumOverlayApi } from './overlayApi'

const props = defineProps({
  height: { type: [Number, String], default: '100%' },
  /** hd/satellite: 高清影像（默认）；normal/tdt: 天地图备用底图 */
  mapType: { type: String, default: 'hd' },
  center: { type: Array, default: () => [104.40769, 37.19945] },
  dataList: { type: Array, default: () => [] },
  roadCenterLines: { type: Array, default: () => [] },
  /** 吊装平台 / 升压站：{ kind, name, geometry, positions, projectId, projectName } */
  facilities: { type: Array, default: () => [] },
  selectedId: { type: [Number, String], default: null },
  showProjectInfoWindow: { type: Boolean, default: true },
  autoRotate: { type: Boolean, default: true },
  autoRotateSpeed: { type: Number, default: AUTO_ROTATE_SPEED_DEG },
  /** 共享地图对用户可见时为 true，隐藏时停转 */
  active: { type: Boolean, default: true },
})

const emit = defineEmits([
  'map-ready',
  'project-marker-click',
  'road-center-line-click',
  'project-fan-click',
  'project-facility-click',
  'map-blank-click',
  'marker-click',
])

const viewerContainer = ref(null)
const viewer = shallowRef(null)
const layerRegistry = new Map()
const PROJECT_AREA_LAYER_ID = '__project_areas__'
const PROJECT_FACILITY_LAYER_ID = '__project_facilities__'
const ROAD_CENTER_LAYER_ID = '__road_center_lines__'
const PROJECT_FAN_LAYER_ID = '__project_fans__'
const PROJECT_LAYER_ID = '__project_markers__'
const tdKey = tdKeyList[Math.floor(Math.random() * tdKeyList.length)]

let eventHandler = null
let resizeObserver = null
let rotateTimerId = 0
let unbindRotatePointer = null
let isProjectFocused = false
let pendingFit = false
let pendingFocusItem = null

const rotateState = {
  isPointerDown: false,
  lastInteractAt: 0,
  lastTickTime: null,
  shouldRotate: () => props.autoRotate && props.active && !isProjectFocused,
}

const mapHeight = computed(() =>
  typeof props.height === 'number' ? `${props.height}px` : props.height,
)

const isAboveHorizon = createHorizonVisibilityTester(Cesium, () => viewer.value)

const overlayApi = createCesiumOverlayApi({
  getViewer: () => viewer.value,
  CesiumLib: Cesium,
  ensureLayer: (id) => ensureLayer(id),
  layerRegistry,
})

/**
 * 确保指定 DataSource 已加入 Viewer。
 *
 * @param {string} id 图层 ID
 * @returns {Promise<object>} CustomDataSource
 */
const ensureLayer = async (id) => {
  if (layerRegistry.has(id)) return layerRegistry.get(id)
  const ds = new Cesium.CustomDataSource(id)
  await viewer.value.dataSources.add(ds)
  layerRegistry.set(id, ds)
  return ds
}

/**
 * 按当前 mapType 替换底图，不换引擎。
 *
 * @returns {void}
 */
const applyBaseImageryLayers = () => {
  if (!viewer.value) return
  viewer.value.imageryLayers.removeAll()
  createBaseImageryLayers(Cesium, { mapType: props.mapType, tdKey }).forEach((layer) => {
    viewer.value.imageryLayers.add(layer)
  })
  viewer.value.scene.requestRender()
}

/**
 * 飞到固定概览高度，不随项目点适配。
 *
 * @param {object} instance Viewer
 * @returns {void}
 */
const placeInitialCamera = (instance) => {
  instance.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(
      props.center[0],
      props.center[1],
      DEFAULT_CAMERA_HEIGHT,
    ),
    duration: 0,
  })
}

/**
 * 从点击命中的道路中取一条；多个项目的道路重叠时优先当前选中项目。
 *
 * @param {object[]} entities 命中的 Entity 列表
 * @returns {object|undefined} 道路 Entity
 */
const pickRoadCenterLineEntity = (entities) => {
  const roads = entities.filter((entity) => entity._layerType === 'roadCenterLine')
  const selectedKey = String(props.selectedId)
  return roads.find((entity) => String(entity._customData.projectId) === selectedKey)
    || roads[0]
}

/**
 * 在点击处叠放的实体中按优先级取一个：项目点、风机、道路、吊装平台 / 升压站依次优先；
 * 场区面不响应点击。设施面积大且常与道路、风机重叠，所以排在最后。
 *
 * @param {object} instance Viewer
 * @param {object} position Cesium.Cartesian2 屏幕坐标
 * @returns {object|null} 命中的 Entity，没有可响应的实体时为 null
 */
const pickClickableEntity = (instance, position) => {
  const entities = instance.scene.drillPick(position)
    .map((picked) => picked?.id)
    .filter((entity) => entity?._customData && entity._layerType !== 'projectArea')
  return entities.find((entity) => entity._layerType === 'projectMarker')
    || entities.find((entity) => entity._layerType === 'projectFan')
    || pickRoadCenterLineEntity(entities)
    || entities.find((entity) => entity._layerType === 'projectFacility')
    || entities[0]
    || null
}

/**
 * 取设施气泡窗锚点：线钉在折线距点击最近处，面钉在点击处；
 * 点不到椭球时退回范围中心。
 *
 * @param {object} instance Viewer
 * @param {{geometry: string, positions: Array}} facility 设施数据
 * @param {object} position Cesium.Cartesian2 屏幕坐标
 * @returns {{longitude: number, latitude: number}|null} 锚点经纬度
 */
const pickFacilityAnchor = (instance, facility, position) => {
  if (facility.geometry === 'polyline') {
    return pickRoadPolylineAnchor(instance, Cesium, facility, position)
  }
  const cartesian = instance.camera.pickEllipsoid(position, Cesium.Ellipsoid.WGS84)
  if (cartesian) {
    const carto = Cesium.Cartographic.fromCartesian(cartesian)
    return {
      longitude: Cesium.Math.toDegrees(carto.longitude),
      latitude: Cesium.Math.toDegrees(carto.latitude),
    }
  }
  return getFacilityCenterLngLat(facility)
}

/**
 * 处理拾取到的实体点击。
 *
 * @param {object} instance Viewer
 * @param {object} entity Cesium Entity
 * @param {object} position Cesium.Cartesian2 屏幕坐标
 * @returns {void}
 */
const handlePickedEntity = (instance, entity, position) => {
  const raw = entity._customData
  if (entity._layerType === 'projectMarker') {
    emit('project-marker-click', { type: 'click', data: raw })
    return
  }
  if (entity._layerType === 'roadCenterLine') {
    const lngLat = pickRoadPolylineAnchor(instance, Cesium, raw, position)
    if (lngLat) emit('road-center-line-click', { data: raw, lngLat })
    return
  }
  if (entity._layerType === 'projectFan') {
    emit('project-fan-click', { data: raw, lngLat: { longitude: raw.lng, latitude: raw.lat } })
    return
  }
  if (entity._layerType === 'projectFacility') {
    const lngLat = pickFacilityAnchor(instance, raw, position)
    if (lngLat) emit('project-facility-click', { data: raw, lngLat })
    return
  }
  emit('marker-click', { type: entity._layerType, data: raw })
}

/**
 * 注册左键点击拾取；未命中可点击要素时发出空白点击。
 *
 * @param {object} instance Viewer
 * @returns {void}
 */
const setupClickHandler = (instance) => {
  eventHandler = new Cesium.ScreenSpaceEventHandler(instance.scene.canvas)
  eventHandler.setInputAction((movement) => {
    const entity = pickClickableEntity(instance, movement.position)
    if (!entity) {
      emit('map-blank-click')
      return
    }
    handlePickedEntity(instance, entity, movement.position)
    instance.scene.requestRender()
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK)
}

/**
 * 启动自转循环并绑定暂停交互。
 *
 * @param {object} instance Viewer
 * @returns {void}
 */
const startRotate = (instance) => {
  stopRotate()
  unbindRotatePointer = bindAutoRotatePointerEvents(instance.scene.canvas, rotateState)
  rotateTimerId = startGlobeRotateLoop({
    getViewer: () => viewer.value,
    CesiumLib: Cesium,
    state: rotateState,
    getSpeedDegPerSec: () => props.autoRotateSpeed,
    onRotate: (instance, radians) => driftGlobeClouds(instance, Cesium, radians),
  })
}

/**
 * 停止自转循环并解绑指针事件。
 *
 * @returns {void}
 */
const stopRotate = () => {
  if (rotateTimerId) {
    clearInterval(rotateTimerId)
    rotateTimerId = 0
  }
  rotateState.lastTickTime = null
  if (unbindRotatePointer) {
    unbindRotatePointer()
    unbindRotatePointer = null
  }
}

/**
 * 项目中心点转到地球背面时隐藏，避免图标穿透地球始终可见。
 *
 * @param {object} position 中心点世界坐标 Cartesian3
 * @returns {object} Cesium.CallbackProperty，位于地球正面时为 true
 */
const createMarkerHorizonShow = (position) => {
  return new Cesium.CallbackProperty(() => isAboveHorizon(position), false)
}

/**
 * 项目名称仅在选中、且中心点位于地球正面时显示。
 *
 * @param {object} item 项目数据
 * @param {object} position 中心点世界坐标 Cartesian3
 * @returns {object} Cesium.CallbackProperty，应显示时为 true
 */
const createMarkerLabelShow = (item, position) => {
  return new Cesium.CallbackProperty(() => {
    if (!props.showProjectInfoWindow) return false
    if (String(item.id) !== String(props.selectedId)) return false
    return isAboveHorizon(position)
  }, false)
}

/**
 * 构建单个项目标记 Entity 配置。
 * 针尖锚定在项目中心经纬度；深度测试保持关闭以免被地表裁切，
 * 背面显隐交给地平线判断。
 *
 * @param {object} item 项目数据
 * @param {{longitude: number, latitude: number}} lngLat 经纬度
 * @returns {object} Entity 配置
 */
const buildProjectEntityOptions = (item, lngLat) => {
  const status = resolveProjectStatus(item)
  const position = Cesium.Cartesian3.fromDegrees(lngLat.longitude, lngLat.latitude)
  return {
    position,
    billboard: {
      image: getProjectPinIconUrl(status),
      width: 28,
      height: 36,
      horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
      verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
      show: createMarkerHorizonShow(position),
    },
    label: {
      text: item.projectName || '',
      font: '13px sans-serif',
      fillColor: Cesium.Color.WHITE,
      outlineColor: Cesium.Color.BLACK,
      outlineWidth: 2,
      style: Cesium.LabelStyle.FILL_AND_OUTLINE,
      verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
      pixelOffset: new Cesium.Cartesian2(0, 40),
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
      showBackground: true,
      backgroundColor: new Cesium.Color(0, 0, 0, 0.55),
      show: createMarkerLabelShow(item, position),
    },
  }
}

/**
 * 向项目图层添加一个标记。
 *
 * @param {object} ds CustomDataSource
 * @param {object} item 项目数据
 * @returns {object|null} 世界坐标，无法解析时返回 null
 */
const addProjectMarkerEntity = (ds, item) => {
  const lngLat = parseProjectLngLat(item)
  if (!lngLat) return null
  const entity = ds.entities.add(buildProjectEntityOptions(item, lngLat))
  entity._customData = item
  entity._layerType = 'projectMarker'
  return entity.position.getValue(Cesium.JulianDate.now())
}

/**
 * 构建贴地场区边线坐标（闭合）。
 *
 * @param {Array<[number, number]>} pairs 经纬度对
 * @returns {object[]} Cartesian3 数组
 */
const buildGroundAreaOutlinePositions = (pairs) => {
  const positions = pairs.map(([lng, lat]) => {
    return Cesium.Cartesian3.fromDegrees(lng, lat)
  })
  if (positions.length < 2) return positions
  positions.push(Cesium.Cartesian3.clone(positions[0]))
  return positions
}

/**
 * 构建场区多边形 Entity 配置（填充 + 贴地边线，对齐 wh-tl-web fw 图层）。
 *
 * @param {Array<{lng: number, lat: number}>} ring 外环顶点
 * @returns {object} Entity 配置
 */
const buildProjectAreaEntityOptions = (ring) => {
  const pairs = projectAreaRingToCoordPairs(ring)
  const hierarchy = new Cesium.PolygonHierarchy(
    pairs.map(([lng, lat]) => Cesium.Cartesian3.fromDegrees(lng, lat)),
  )
  const fill = Cesium.Color.fromCssColorString(PROJECT_AREA_FILL_COLOR)
    .withAlpha(PROJECT_AREA_FILL_ALPHA)
  const outline = Cesium.Color.fromCssColorString(PROJECT_AREA_OUTLINE_COLOR)
  return {
    polygon: {
      hierarchy,
      material: new Cesium.ColorMaterialProperty(fill),
      outline: false,
      classificationType: Cesium.ClassificationType.TERRAIN,
    },
    polyline: {
      positions: buildGroundAreaOutlinePositions(pairs),
      width: PROJECT_AREA_OUTLINE_WIDTH,
      material: new Cesium.ColorMaterialProperty(outline),
      clampToGround: true,
      arcType: Cesium.ArcType.GEODESIC,
    },
  }
}

/**
 * 当前选中项目是否应展示场区（对齐 wh-tl-web：进入项目视角后再显示场区 KML）。
 *
 * @param {object} item 项目数据
 * @returns {boolean} 是否绘制场区
 */
const shouldRenderProjectArea = (item) => {
  if (props.selectedId == null || props.selectedId === '') return false
  return String(item.id) === String(props.selectedId)
}

/**
 * 向场区图层添加一个多边形。
 *
 * @param {object} ds CustomDataSource
 * @param {object} item 项目数据
 * @returns {void}
 */
const addProjectAreaEntity = (ds, item) => {
  if (!shouldRenderProjectArea(item)) return
  const ring = getProjectAreaRing(item)
  if (!ring) return
  const entity = ds.entities.add(buildProjectAreaEntityOptions(ring))
  entity._customData = item
  entity._layerType = 'projectArea'
}

/**
 * 按当前页列表重绘场区范围，不改变相机。
 *
 * @returns {Promise<void>}
 */
const renderProjectAreas = async () => {
  if (!viewer.value) return
  const ds = await ensureLayer(PROJECT_AREA_LAYER_ID)
  ds.entities.removeAll()
  if (!props.dataList?.length) return
  props.dataList.forEach((item) => {
    try {
      addProjectAreaEntity(ds, item)
    } catch (error) {
      console.warn('项目场区添加失败：', item, error)
    }
  })
  viewer.value.scene.requestRender()
}

/**
 * 向风机图层添加一个项目的全部风机。
 *
 * @param {object} ds CustomDataSource
 * @param {object} item 项目数据，含 fjContent
 * @returns {void}
 */
const addProjectFanEntities = (ds, item) => {
  getProjectFanPoints(item).forEach((point) => {
    const entity = ds.entities.add(buildFanEntityOptions(Cesium, point, isAboveHorizon))
    entity._customData = { ...point, projectId: item.id, projectName: item.projectName }
    entity._layerType = 'projectFan'
  })
}

/**
 * 按当前页列表重绘各项目风机点位，不改变相机。
 *
 * @returns {Promise<void>}
 */
const renderProjectFans = async () => {
  if (!viewer.value) return
  const ds = await ensureLayer(PROJECT_FAN_LAYER_ID)
  ds.entities.removeAll()
  const list = props.dataList || []
  list.forEach((item) => {
    try {
      addProjectFanEntities(ds, item)
    } catch (error) {
      console.warn('项目风机添加失败：', item, error)
    }
  })
  viewer.value.scene.requestRender()
}

/**
 * 按当前页列表重绘场区、风机与项目标记，不改变相机。
 *
 * @returns {Promise<void>}
 */
const renderProjectOverlays = async () => {
  await renderProjectAreas()
  await renderProjectFans()
  await renderProjectMarkers()
}

/**
 * 为道路折线实体挂名称标签（折线中点锚点）。
 *
 * @param {object} entity Cesium Entity
 * @param {string} name 路段名称
 * @param {object[]} positions Cartesian3 数组
 * @returns {void}
 */
const attachRoadCenterLineLabel = (entity, name, positions) => {
  const text = String(name || '').trim()
  if (!text || positions.length < 2) return
  const anchor = positions[Math.floor(positions.length / 2)]
  entity.position = anchor
  entity.label = {
    text,
    font: '13px "Microsoft YaHei", sans-serif',
    fillColor: Cesium.Color.fromCssColorString(ROAD_CENTER_LINE_STYLE.labelColor),
    outlineColor: Cesium.Color.fromCssColorString(
      ROAD_CENTER_LINE_STYLE.labelOutlineColor,
    ),
    outlineWidth: 3,
    style: Cesium.LabelStyle.FILL_AND_OUTLINE,
    horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
    verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
    pixelOffset: new Cesium.Cartesian2(0, -6),
    disableDepthTestDistance: Number.POSITIVE_INFINITY,
    scaleByDistance: new Cesium.NearFarScalar(600, 1.1, 9000, 0.55),
    translucencyByDistance: new Cesium.NearFarScalar(9000, 1.0, 14000, 0.0),
  }
}

/**
 * 构建道路中心线 Entity 配置。
 *
 * @param {object} line 折线数据
 * @returns {object|null} Entity 配置，无效时为 null
 */
const buildRoadCenterLineEntityOptions = (line) => {
  const positions = (line.positions || []).map((p) => {
    return Cesium.Cartesian3.fromDegrees(p.lng, p.lat, p.alt || 0)
  })
  if (positions.length < 2) return null
  const color = Cesium.Color.fromCssColorString(ROAD_CENTER_LINE_STYLE.lineColor)
    .withAlpha(ROAD_CENTER_LINE_STYLE.lineAlpha)
  const options = {
    name: line.name,
    polyline: {
      positions,
      width: ROAD_CENTER_LINE_STYLE.lineWidth,
      material: new Cesium.ColorMaterialProperty(color),
      clampToGround: true,
      arcType: Cesium.ArcType.GEODESIC,
    },
  }
  return { options, positions }
}

/**
 * 按 roadCenterLines 重绘道路中心线图层。
 *
 * @returns {Promise<void>}
 */
const renderRoadCenterLines = async () => {
  if (!viewer.value) return
  const ds = await ensureLayer(ROAD_CENTER_LAYER_ID)
  ds.entities.removeAll()
  const lines = props.roadCenterLines || []
  lines.forEach((line) => {
    try {
      const built = buildRoadCenterLineEntityOptions(line)
      if (!built) return
      const entity = ds.entities.add(built.options)
      attachRoadCenterLineLabel(entity, line.name, built.positions)
      entity._customData = line
      entity._layerType = 'roadCenterLine'
    } catch (error) {
      console.warn('道路中心线添加失败：', line, error)
    }
  })
  viewer.value.scene.requestRender()
}

/**
 * 清空道路中心线图层。
 *
 * @returns {Promise<void>}
 */
const clearRoadCenterLines = async () => {
  if (!viewer.value) return
  const ds = layerRegistry.get(ROAD_CENTER_LAYER_ID)
  if (!ds) return
  ds.entities.removeAll()
  viewer.value.scene.requestRender()
}

/**
 * 按 facilities 重绘吊装平台 / 升压站图层。
 *
 * @returns {Promise<void>}
 */
const renderProjectFacilities = async () => {
  if (!viewer.value) return
  const ds = await ensureLayer(PROJECT_FACILITY_LAYER_ID)
  ds.entities.removeAll()
  ;(props.facilities || []).forEach((facility) => {
    try {
      const entity = ds.entities.add(buildFacilityEntityOptions(Cesium, facility))
      entity._customData = facility
      entity._layerType = 'projectFacility'
    } catch (error) {
      console.warn('吊装平台 / 升压站添加失败：', facility, error)
    }
  })
  viewer.value.scene.requestRender()
}

/**
 * 飞到单个吊装平台 / 升压站：保持当前朝向、30° 俯角，并停止自转。
 *
 * @param {{positions: Array<{lng: number, lat: number}>}} facility 设施数据
 * @returns {boolean} 已发起飞行时为 true
 */
const focusFacility = (facility) => {
  if (!viewer.value || !facility?.positions?.length) return false
  isProjectFocused = true
  rotateState.lastInteractAt = Date.now()
  return flyToRoadPolylines(viewer.value, Cesium, [facility], {
    complete: markRotateIdle,
  })
}

/**
 * 飞到当前道路中心线范围。
 *
 * @returns {boolean} 已发起飞行时为 true
 */
const flyToRoadCenterLines = () => {
  if (!viewer.value || !props.roadCenterLines?.length) return false
  isProjectFocused = true
  rotateState.lastInteractAt = Date.now()
  return flyToRoadPolylines(viewer.value, Cesium, props.roadCenterLines, {
    complete: markRotateIdle,
  })
}

/**
 * 飞到单条道路：保持当前朝向、30° 俯角，并停止自转。
 *
 * @param {{positions: Array<{lng: number, lat: number}>}} line 道路折线
 * @returns {boolean} 已发起飞行时为 true
 */
const focusRoadLine = (line) => {
  if (!viewer.value || !line?.positions?.length) return false
  isProjectFocused = true
  rotateState.lastInteractAt = Date.now()
  return flyToRoadPolylines(viewer.value, Cesium, [line], {
    complete: markRotateIdle,
  })
}

/**
 * 飞到单个风机：保持当前朝向、30° 俯角，并停止自转。
 *
 * @param {{lng: number, lat: number}} point 风机点位
 * @returns {boolean} 已发起飞行时为 true
 */
const focusFanPoint = (point) => {
  if (!viewer.value) return false
  isProjectFocused = true
  rotateState.lastInteractAt = Date.now()
  return flyToFanPoint(viewer.value, Cesium, point, {
    complete: markRotateIdle,
  })
}

/**
 * 按当前页列表重绘项目标记，不改变相机。
 *
 * @returns {Promise<void>}
 */
const renderProjectMarkers = async () => {
  if (!viewer.value) return
  const ds = await ensureLayer(PROJECT_LAYER_ID)
  ds.entities.removeAll()
  if (!props.dataList?.length) return
  props.dataList.forEach((item) => {
    try {
      addProjectMarkerEntity(ds, item)
    } catch (error) {
      console.warn('项目点位添加失败：', item, error)
    }
  })
  viewer.value.scene.requestRender()
}

/**
 * 选中项变化后请求重绘。名称显隐由 CallbackProperty 读取 selectedId 与地平线。
 *
 * @returns {void}
 */
const updateSelectedLabels = () => {
  viewer.value?.scene.requestRender()
}

/**
 * 记录最近一次相机动作结束时间，idle 后再恢复自转。
 *
 * @returns {void}
 */
const markRotateIdle = () => {
  rotateState.lastInteractAt = Date.now()
}

/**
 * 将相机飞到指定项目并停止自转。
 *
 * @param {object} item 项目数据，需含 id
 * @returns {void}
 */
const focusProject = (item) => {
  if (!item) return
  if (!viewer.value) {
    pendingFocusItem = item
    return
  }
  isProjectFocused = true
  rotateState.lastInteractAt = Date.now()
  flyToProjectItemView(viewer.value, Cesium, item, {
    complete: () => {
      markRotateIdle()
      renderProjectAreas()
    },
  })
}

/**
 * 按当前项目点飞到适配视角：单点市级高度，多点包围球。
 * 初始化不会自动调用，需要时主动调用即可。
 *
 * @returns {void}
 */
const fitToProjectMarkers = () => {
  if (!viewer.value) {
    pendingFit = true
    return
  }
  isProjectFocused = false
  rotateState.lastInteractAt = Date.now()
  flyToProjectFitView(viewer.value, Cesium, props.dataList, {
    complete: markRotateIdle,
  })
}

/**
 * 初始化完成后补做等待中的相机动作。
 *
 * @returns {void}
 */
const flushPendingCamera = () => {
  if (pendingFocusItem) {
    const item = pendingFocusItem
    pendingFocusItem = null
    pendingFit = false
    focusProject(item)
    return
  }
  if (!pendingFit) return
  pendingFit = false
  fitToProjectMarkers()
}

/**
 * 创建 Viewer 并挂上底图、相机、自转、标记。
 *
 * @returns {Promise<void>}
 */
const initViewer = async () => {
  await nextTick()
  if (!viewerContainer.value) return
  Cesium.Ion.defaultAccessToken = ''
  const instance = new Cesium.Viewer(
    viewerContainer.value,
    createManageViewerOptions(Cesium),
  )
  viewer.value = instance
  try {
    applyOpaqueGlobeScene(instance, Cesium)
  } catch (error) {
    console.warn('Cesium 场景外观设置失败：', error)
  }
  applyLeftPanRightRotate(instance, Cesium)
  applyBaseImageryLayers()
  placeInitialCamera(instance)
  await ensureLayer(PROJECT_AREA_LAYER_ID)
  await ensureLayer(PROJECT_FACILITY_LAYER_ID)
  await ensureLayer(ROAD_CENTER_LAYER_ID)
  await ensureLayer(PROJECT_FAN_LAYER_ID)
  await ensureLayer(PROJECT_LAYER_ID)
  setupClickHandler(instance)
  startRotate(instance)
  bindResizeObserver()
  emit('map-ready', instance)
  if (props.dataList?.length) await renderProjectOverlays()
  if (props.facilities?.length) await renderProjectFacilities()
  flushPendingCamera()
}

/**
 * 容器尺寸变化时重绘 Viewer。
 *
 * @returns {void}
 */
const bindResizeObserver = () => {
  if (!viewerContainer.value || typeof ResizeObserver === 'undefined') return
  resizeObserver = new ResizeObserver(() => resizeMapView())
  resizeObserver.observe(viewerContainer.value)
}

/**
 * 触发地图重绘（窗口或面板尺寸变化时调用）。
 *
 * @returns {void}
 */
const resizeMapView = () => {
  if (!viewer.value) return
  viewer.value.resize()
  viewer.value.scene.requestRender()
}

/**
 * 获取原生 Viewer。
 *
 * @returns {object|null} Cesium.Viewer
 */
const getViewer = () => viewer.value

watch(() => props.mapType, () => applyBaseImageryLayers())
watch(() => props.dataList, () => {
  if (viewer.value) renderProjectOverlays()
}, { deep: true, flush: 'sync' })
watch(() => props.selectedId, () => {
  updateSelectedLabels()
  if (viewer.value) renderProjectAreas()
})
watch(() => props.roadCenterLines, () => {
  if (viewer.value) renderRoadCenterLines()
}, { deep: true, flush: 'sync' })
watch(() => props.facilities, () => {
  if (viewer.value) renderProjectFacilities()
}, { flush: 'sync' })

onMounted(() => {
  initViewer()
})

onBeforeUnmount(() => {
  stopRotate()
  resizeObserver?.disconnect()
  resizeObserver = null
  if (eventHandler) {
    eventHandler.destroy()
    eventHandler = null
  }
  layerRegistry.clear()
  if (viewer.value && !viewer.value.isDestroyed()) {
    viewer.value.destroy()
    viewer.value = null
  }
})

defineExpose({
  ...overlayApi,
  renderProjectMarkers,
  renderProjectAreas,
  renderProjectOverlays,
  fitToProjectMarkers,
  focusProject,
  renderRoadCenterLines,
  clearRoadCenterLines,
  flyToRoadCenterLines,
  focusRoadLine,
  focusFanPoint,
  renderProjectFacilities,
  focusFacility,
  resizeMapView,
  getViewer,
})
</script>

<style scoped>
.cesium-map-container {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: clip;
  pointer-events: auto;
  background: #05070f url('@/assets/img/home/aiearth-starfield.jpg') center / cover no-repeat;
}

.cesium-viewer-inner {
  width: 100%;
  height: 100%;
}

:deep(.cesium-widget canvas) {
  width: 100% !important;
  height: 100% !important;
}
</style>
