<template>
  <div class="cesium-map-container" :style="{ height: mapHeight }">
    <div ref="viewerContainer" class="cesium-viewer-inner"></div>
    <slot></slot>
  </div>
</template>

<script setup>
/**
 * 项目管理共享 Cesium 地图：高清影像底图、项目标记、地球自转。
 * 左键平移、右键旋转、滚轮缩放；无星空、无太空底图。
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
  getProjectPinIconUrl,
  parseProjectLngLat,
  resolveProjectStatus,
} from '@/utils/cesiumProjectMarkerUtils'
import {
  CITY_VIEW_ZOOM,
  applyOpaqueGlobeScene,
  createManageViewerOptions,
  zoomToHeight,
} from '@/utils/cesiumViewerScene'
import { createCesiumOverlayApi } from './overlayApi'

const props = defineProps({
  height: { type: [Number, String], default: '100%' },
  /** hd/satellite: 高清影像（默认）；normal/tdt: 天地图备用底图 */
  mapType: { type: String, default: 'hd' },
  center: { type: Array, default: () => [104.40769, 37.19945] },
  zoom: { type: Number, default: 5 },
  dataList: { type: Array, default: () => [] },
  selectedId: { type: [Number, String], default: null },
  showProjectInfoWindow: { type: Boolean, default: true },
  autoFitProjectView: { type: Boolean, default: true },
  autoRotate: { type: Boolean, default: true },
  autoRotateSpeed: { type: Number, default: AUTO_ROTATE_SPEED_DEG },
  /** 共享地图对用户可见时为 true，隐藏时停转 */
  active: { type: Boolean, default: true },
})

const emit = defineEmits(['map-ready', 'project-marker-click', 'marker-click'])

const viewerContainer = ref(null)
const viewer = shallowRef(null)
const layerRegistry = new Map()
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
 * 无项目时飞到中国附近概览高度。
 *
 * @param {object} instance Viewer
 * @returns {void}
 */
const placeInitialCamera = (instance) => {
  instance.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(
      props.center[0],
      props.center[1],
      zoomToHeight(props.zoom),
    ),
    duration: 0,
  })
}

/**
 * 处理拾取到的实体点击。
 *
 * @param {object} entity Cesium Entity
 * @returns {void}
 */
const handlePickedEntity = (entity) => {
  const raw = entity._customData
  if (!raw) return
  if (entity._layerType === 'projectMarker') {
    emit('project-marker-click', { type: 'click', data: raw })
    return
  }
  emit('marker-click', { type: entity._layerType, data: raw })
}

/**
 * 注册左键点击拾取。
 *
 * @param {object} instance Viewer
 * @returns {void}
 */
const setupClickHandler = (instance) => {
  eventHandler = new Cesium.ScreenSpaceEventHandler(instance.scene.canvas)
  eventHandler.setInputAction((movement) => {
    const picked = instance.scene.pick(movement.position)
    if (!Cesium.defined(picked) || !picked.id) return
    handlePickedEntity(picked.id)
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
 * 构建单个项目标记 Entity 配置。
 *
 * @param {object} item 项目数据
 * @param {{longitude: number, latitude: number}} lngLat 经纬度
 * @returns {object} Entity 配置
 */
const buildProjectEntityOptions = (item, lngLat) => {
  const selected = String(item.id) === String(props.selectedId)
  const status = resolveProjectStatus(item)
  return {
    position: Cesium.Cartesian3.fromDegrees(lngLat.longitude, lngLat.latitude),
    billboard: {
      image: getProjectPinIconUrl(status),
      width: 28,
      height: 36,
      verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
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
      show: Boolean(props.showProjectInfoWindow && selected),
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
 * 按 selectedId 更新名称 Label 显隐。
 *
 * @returns {void}
 */
const updateSelectedLabels = () => {
  const ds = layerRegistry.get(PROJECT_LAYER_ID)
  if (!ds) return
  ds.entities.values.forEach((entity) => {
    if (!entity.label) return
    const selected = String(entity._customData?.id) === String(props.selectedId)
    entity.label.show = Boolean(props.showProjectInfoWindow && selected)
  })
  viewer.value?.scene.requestRender()
}

/**
 * 收集当前项目标记的世界坐标。
 *
 * @returns {object[]} Cartesian3 数组
 */
const collectMarkerPositions = () => {
  return (props.dataList || [])
    .map((item) => parseProjectLngLat(item))
    .filter(Boolean)
    .map((lngLat) => Cesium.Cartesian3.fromDegrees(lngLat.longitude, lngLat.latitude))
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
 * 飞到单个项目的市级高度。
 *
 * @param {number} longitude 经度
 * @param {number} latitude 纬度
 * @returns {void}
 */
const flyToCityView = (longitude, latitude) => {
  viewer.value.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(
      longitude,
      latitude,
      zoomToHeight(CITY_VIEW_ZOOM),
    ),
    duration: 1.5,
    complete: markRotateIdle,
  })
}

/**
 * 多点时用包围球框住当前页项目。
 *
 * @param {object[]} positions Cartesian3 数组
 * @returns {void}
 */
const flyToMarkerBounds = (positions) => {
  const sphere = Cesium.BoundingSphere.fromPoints(positions)
  const range = Math.max(sphere.radius * 2.5, 200000)
  viewer.value.camera.flyToBoundingSphere(sphere, {
    duration: 1.5,
    offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-45), range),
    complete: markRotateIdle,
  })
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
  const lngLat = parseProjectLngLat(item)
  if (!lngLat) return
  isProjectFocused = true
  rotateState.lastInteractAt = Date.now()
  flyToCityView(lngLat.longitude, lngLat.latitude)
}

/**
 * 按当前项目标记适配地图视角；总览/多点后恢复自转。
 *
 * @returns {void}
 */
const fitToProjectMarkers = () => {
  if (!viewer.value) {
    pendingFit = true
    return
  }
  isProjectFocused = false
  if (!props.autoFitProjectView) return
  const positions = collectMarkerPositions()
  if (!positions.length) return
  rotateState.lastInteractAt = Date.now()
  if (positions.length === 1) {
    const carto = Cesium.Cartographic.fromCartesian(positions[0])
    flyToCityView(
      Cesium.Math.toDegrees(carto.longitude),
      Cesium.Math.toDegrees(carto.latitude),
    )
    return
  }
  flyToMarkerBounds(positions)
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
  if (pendingFit) {
    pendingFit = false
    fitToProjectMarkers()
  }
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
  await ensureLayer(PROJECT_LAYER_ID)
  setupClickHandler(instance)
  startRotate(instance)
  bindResizeObserver()
  emit('map-ready', instance)
  if (props.dataList?.length) await renderProjectMarkers()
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
  if (viewer.value) renderProjectMarkers()
}, { deep: true, flush: 'sync' })
watch(() => props.selectedId, () => updateSelectedLabels())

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
  fitToProjectMarkers,
  focusProject,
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
  background: #f5f7fb;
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
