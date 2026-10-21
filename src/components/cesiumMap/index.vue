<template>
  <div class="cesium-map-container" :style="{ height: mapHeight }">
    <div ref="viewerContainer" class="cesium-viewer-inner"></div>
    <!-- 自定义信息弹窗 -->
    <div v-if="infoWindow.visible" class="cs-info-window" :style="infoWindow.style">
      <button class="cs-info-close" @click="closeInfoWindow">×</button>
      <div class="cs-info-title">{{ infoWindow.data.projectName }}</div>
      <div class="cs-info-address">{{ infoWindow.data.addressDetail }}</div>
      <div class="cs-info-status">
        状态：{{ getProjectStatusText(infoWindow.data.projectStatus) }}
      </div>
      <div class="cs-info-buttons">
        <button class="cs-btn cs-btn-primary" @click="handleInfoWindowAction('可视化查看', infoWindow.data)">
          可视化查看
        </button>
        <button
          class="cs-btn"
          :class="infoWindow.data.projectStatus === 7 ? '' : 'disabled'"
          :disabled="infoWindow.data.projectStatus !== 7"
          @click="handleInfoWindowAction('报告预览', infoWindow.data)"
        >
          报告预览
        </button>
        <button
          class="cs-btn"
          :class="infoWindow.data.projectStatus === 7 ? '' : 'disabled'"
          :disabled="infoWindow.data.projectStatus !== 7"
          @click="handleInfoWindowAction('报告下载', infoWindow.data)"
        >
          报告下载
        </button>
      </div>
    </div>
    <slot></slot>
  </div>
</template>

<script setup>
/**
 * CesiumMap.vue
 *
 * 高清影像底图（天地图备用）+ Cesium 三维地图组件
 * 接口与原 TdMap.vue 保持兼容，可直接替换。
 *
 * 依赖安装:
 *   pnpm add cesium
 *   pnpm add -D vite-plugin-cesium
 *
 * vite.config.js 中添加:
 *   import cesium from 'vite-plugin-cesium'
 *   plugins: [vue(), cesium()]
 *
 * 公开方法 (expose):
 *   addPointLayer(id, points, options)   — 添加点图层
 *   addLineLayer(id, lines, options)     — 添加线图层
 *   addPolygonLayer(id, polygons, opts)  — 添加面图层
 *   removeLayer(id)                      — 移除指定图层
 *   clearLayer(id)                       — 清空指定图层内容
 *   clearAllLayers()                     — 清空所有图层
 *   toggleLayerVisible(id, visible)      — 显隐图层
 *   flyToLayer(id)                       — 飞行到图层范围
 *   flyToPosition(lng, lat, height)      — 飞行到坐标
 *   resizeMapView()                      — 触发地图重绘（窗口变化时调用）
 *   addMarkerFan(data, type, key)        — 兼容 TdMap.addMarkerFan
 *   addPolygon(data, type, key)          — 兼容 TdMap.addPolygon
 *   removeOverlaysByType(type, key)      — 兼容 TdMap.removeOverlaysByType
 *   getViewer()                          — 获取原生 Cesium.Viewer 实例
 */

import {
  ref,
  reactive,
  computed,
  shallowRef,
  watch,
  onMounted,
  onBeforeUnmount,
  nextTick
} from 'vue'
import { useRouter } from 'vue-router'
import * as Cesium from 'cesium'
import 'cesium/Build/Cesium/Widgets/widgets.css'
import { tdKeyList } from '@/assets/js/static'
import { createHdCesiumImageryLayer } from '@/utils/mapLayers'

// ─── Props ────────────────────────────────────────────────────────────────────
const props = defineProps({
  height: {
    type: [Number, String],
    default: '100%'
  },
  /** hd/satellite: 高清影像（默认）；normal/tdt: 天地图备用底图 */
  mapType: {
    type: String,
    default: 'hd'
  },
  /** 初始中心 [lng, lat] */
  center: {
    type: Array,
    default: () => [104.40769, 37.19945]
  },
  /** 初始缩放层级（近似转换为 Cesium 高度） */
  zoom: {
    type: Number,
    default: 5
  },
  /** 项目列表，自动渲染项目标记 */
  dataList: {
    type: Array,
    default: () => []
  },
  /** 点击项目标记后是否显示信息弹窗 */
  showProjectInfoWindow: {
    type: Boolean,
    default: true
  },
  /** dataList 变化后自动适配视角 */
  autoFitProjectView: {
    type: Boolean,
    default: true
  }
})

// ─── Emits ────────────────────────────────────────────────────────────────────
const emit = defineEmits(['map-ready', 'project-marker-click', 'marker-click'])

// ─── 内部状态 ─────────────────────────────────────────────────────────────────
const router = useRouter()
const viewerContainer = ref(null)

/** 使用 shallowRef，避免 Vue 对 Cesium 对象做深度响应式代理（性能关键） */
const viewer = shallowRef(null)

/** 图层注册表：id → Cesium.CustomDataSource */
const layerRegistry = new Map()

/** ScreenSpaceEventHandler，卸载时统一销毁 */
let eventHandler = null

/** 天地图 key */
const tdKey = tdKeyList[Math.floor(Math.random() * tdKeyList.length)]

/** 项目标记专用 DataSource */
const PROJECT_LAYER_ID = '__project_markers__'

// ─── 信息弹窗状态（纯 Vue 响应式，不依赖 Cesium InfoBox）────────────────────
const infoWindow = reactive({
  visible: false,
  data: {},
  style: { left: '0px', top: '0px' }
})

// ─── 计算属性 ─────────────────────────────────────────────────────────────────
const mapHeight = computed(() =>
  typeof props.height === 'number' ? `${props.height}px` : props.height
)

// ─── Zoom → 相机高度换算（近似）──────────────────────────────────────────────
const zoomToHeight = (zoom) => {
  // 粗略换算：zoom 5 ≈ 5,000,000m；每增加 1 级缩小约 1.8 倍
  return 5000000 / Math.pow(1.8, zoom - 5)
}

// ─── 底图配置 ─────────────────────────────────────────────────────────────────
const LAYER_CONFIGS = {
  satellite: [
    { layer: 'img', style: 'default', format: 'tiles', tileMatrixSetID: 'w' },
    { layer: 'cia', style: 'default', format: 'tiles', tileMatrixSetID: 'w' }
  ],
  normal: [
    { layer: 'vec', style: 'default', format: 'tiles', tileMatrixSetID: 'w' },
    { layer: 'cva', style: 'default', format: 'tiles', tileMatrixSetID: 'w' }
  ]
}

const createTdtProvider = (cfg) =>
  new Cesium.WebMapTileServiceImageryProvider({
    url: `https://t{s}.tianditu.gov.cn/${cfg.layer}_w/wmts?tk=${tdKey}`,
    layer: cfg.layer,
    style: cfg.style,
    format: cfg.format,
    tileMatrixSetID: cfg.tileMatrixSetID,
    subdomains: ['0', '1', '2', '3', '4', '5', '6', '7'],
    maximumLevel: 18,
    credit: new Cesium.Credit('© 天地图')
  })

/**
 * 是否使用天地图备用底图。
 *
 * @returns {boolean} true 表示加载天地图，否则加载高清影像
 */
const useTdtBackup = () =>
  props.mapType === 'normal' || props.mapType === 'tdt'

/**
 * 创建当前底图 ImageryLayer 列表。
 *
 * @returns {object[]} Cesium.ImageryLayer 数组
 */
const createBaseImageryLayers = () => {
  if (useTdtBackup()) {
    const type = props.mapType === 'normal' ? 'normal' : 'satellite'
    const cfgs = LAYER_CONFIGS[type] || LAYER_CONFIGS.satellite
    return cfgs.map((cfg) =>
      new Cesium.ImageryLayer(createTdtProvider(cfg))
    )
  }
  return [createHdCesiumImageryLayer(Cesium)]
}

// ─── 初始化 Viewer ────────────────────────────────────────────────────────────
const initViewer = async () => {
  await nextTick()
  if (!viewerContainer.value) return

  // 关闭 ion，避免 token 警告
  Cesium.Ion.defaultAccessToken = ''

  const v = new Cesium.Viewer(viewerContainer.value, {
    animation: false,
    baseLayerPicker: false,
    fullscreenButton: false,
    geocoder: false,
    homeButton: false,
    infoBox: false,             // 使用自定义弹窗
    sceneModePicker: false,
    selectionIndicator: false,
    timeline: false,
    navigationHelpButton: false,
    navigationInstructionsInitiallyVisible: false,
    imageryProvider: false,     // 手动添加底图
    baseLayer: false,
    terrainProvider: new Cesium.EllipsoidTerrainProvider(),
    // 按需渲染：只有场景变化时才重绘，大幅降低 GPU 占用
    requestRenderMode: true,
    maximumRenderTimeChange: Infinity
  })

  // 隐藏 Cesium logo
  v.cesiumWidget.creditContainer.style.display = 'none'

  // 默认添加高清影像；天地图作为备用底图
  createBaseImageryLayers().forEach((layer) => {
    v.imageryLayers.add(layer)
  })

  // 初始视角
  v.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(
      props.center[0],
      props.center[1],
      zoomToHeight(props.zoom)
    ),
    duration: 0
  })

  viewer.value = v

  // 注册项目标记图层
  await _ensureLayer(PROJECT_LAYER_ID)

  // 注册点击事件
  _setupClickHandler()

  emit('map-ready', v)

  // 如果 dataList 已有数据，立即渲染
  if (props.dataList?.length) {
    await renderProjectMarkers()
  }
}

// ─── 确保图层存在 ─────────────────────────────────────────────────────────────
const _ensureLayer = async (id) => {
  if (layerRegistry.has(id)) return layerRegistry.get(id)
  const ds = new Cesium.CustomDataSource(id)
  await viewer.value.dataSources.add(ds)
  layerRegistry.set(id, ds)
  return ds
}

// ─── 点击事件处理 ─────────────────────────────────────────────────────────────
const _setupClickHandler = () => {
  eventHandler = new Cesium.ScreenSpaceEventHandler(viewer.value.scene.canvas)

  eventHandler.setInputAction((movement) => {
    const picked = viewer.value.scene.pick(movement.position)
    if (!Cesium.defined(picked)) {
      closeInfoWindow()
      return
    }

    const entity = picked.id
    if (!entity) return

    const raw = entity._customData
    if (!raw) return

    const layerType = entity._layerType

    if (layerType === 'projectMarker') {
      emit('project-marker-click', { type: 'click', data: raw })

      if (props.showProjectInfoWindow) {
        // 将 Cesium 屏幕坐标转为 DOM 坐标显示弹窗
        const pos = movement.position
        infoWindow.data = raw
        infoWindow.style = {
          left: `${pos.x + 12}px`,
          top: `${pos.y - 20}px`
        }
        infoWindow.visible = true
      }
    } else {
      emit('marker-click', { type: layerType, data: raw })
    }

    // 按需渲染模式下手动触发一次重绘
    viewer.value.scene.requestRender()
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK)
}

// ─── 项目状态文本 ─────────────────────────────────────────────────────────────
const getProjectStatusText = (status) => {
  const map = { 7: '正常', 4: '预警', 3: '异常' }
  return map[status] || '未知'
}

// ─── 关闭信息弹窗 ─────────────────────────────────────────────────────────────
const closeInfoWindow = () => {
  infoWindow.visible = false
  infoWindow.data = {}
}

// ─── 信息弹窗按钮操作 ─────────────────────────────────────────────────────────
const handleInfoWindowAction = (action, data) => {
  closeInfoWindow()
  if (action === '可视化查看') {
    router.push({ path: '/projectInfo', query: { projectId: data.projectId } })
  } else if (action === '报告预览') {
    router.push(`/report/preview/${data.projectId}`)
  } else if (action === '报告下载') {
    emit('project-marker-click', { type: 'download', data })
  }
}

// ─── 项目标记图标（Billboard）────────────────────────────────────────────────
// 使用 canvas 绘制纯色圆形定位图标，避免依赖图片资源
const _makeProjectIcon = (status) => {
  const colorMap = { 7: '#52c41a', 4: '#faad14', 3: '#ff4d4f' }
  const color = colorMap[status] || colorMap[7]
  const size = 32
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size + 8 // 留出尖角空间
  const ctx = canvas.getContext('2d')

  // 圆形
  ctx.beginPath()
  ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 2
  ctx.stroke()

  // 内部白色定位点
  ctx.beginPath()
  ctx.arc(size / 2, size / 2, 5, 0, Math.PI * 2)
  ctx.fillStyle = '#ffffff'
  ctx.fill()

  return canvas.toDataURL()
}

// ─── 渲染项目标记 ─────────────────────────────────────────────────────────────
const renderProjectMarkers = async () => {
  if (!viewer.value) return

  const ds = await _ensureLayer(PROJECT_LAYER_ID)
  ds.entities.removeAll()

  if (!props.dataList?.length) return

  const positions = []

  props.dataList.forEach((item) => {
    if (!item.latLngCenter) return
    try {
      const [latStr, lngStr] = item.latLngCenter.split(',')
      const lat = Number(latStr)
      const lng = Number(lngStr)
      if (!lat || !lng) return

      const position = Cesium.Cartesian3.fromDegrees(lng, lat)
      positions.push(position)

      const entity = ds.entities.add({
        position,
        billboard: {
          image: _makeProjectIcon(item.projectStatus),
          width: 32,
          height: 32,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          disableDepthTestDistance: Number.POSITIVE_INFINITY
        },
        label: {
          text: item.projectName || '',
          font: '12px sans-serif',
          fillColor: Cesium.Color.WHITE,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 2,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: Cesium.VerticalOrigin.TOP,
          pixelOffset: new Cesium.Cartesian2(0, 4),
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
          showBackground: true,
          backgroundColor: new Cesium.Color(0, 0, 0, 0.5)
        }
      })

      entity._customData = item
      entity._layerType = 'projectMarker'
    } catch (e) {
      console.warn('项目标记添加失败:', item, e)
    }
  })

  if (!props.autoFitProjectView || !positions.length) return

  if (positions.length === 1) {
    viewer.value.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(
        ...Cesium.Cartographic.fromCartesian(positions[0])
          ? (() => {
            const c = Cesium.Cartographic.fromCartesian(positions[0])
            return [
              Cesium.Math.toDegrees(c.longitude),
              Cesium.Math.toDegrees(c.latitude),
              100000
            ]
          })()
          : [props.center[0], props.center[1], 100000]
      ),
      duration: 1.5
    })
  } else {
    viewer.value.zoomTo(ds)
  }

  viewer.value.scene.requestRender()
}

// ─── watch dataList 变化自动刷新标记 ─────────────────────────────────────────
watch(
  () => props.dataList,
  () => {
    if (viewer.value) renderProjectMarkers()
  },
  { deep: true }
)

// ─── 公开：点图层 ─────────────────────────────────────────────────────────────
/**
 * @param {string} id  图层唯一 ID
 * @param {Array}  points  [{ lng, lat, label?, color?, size?, data? }, ...]
 * @param {Object} options  { color, size, label }
 */
const addPointLayer = async (id, points, options = {}) => {
  if (!viewer.value || !points?.length) return
  const ds = await _ensureLayer(id)
  ds.entities.removeAll()

  const {
    color = Cesium.Color.DODGERBLUE,
    size = 12,
    showLabel = true
  } = options

  points.forEach((pt) => {
    if (!pt.lng || !pt.lat) return
    const entity = ds.entities.add({
      position: Cesium.Cartesian3.fromDegrees(pt.lng, pt.lat),
      point: {
        pixelSize: pt.size ?? size,
        color: pt.color ? Cesium.Color.fromCssColorString(pt.color) : color,
        outlineColor: Cesium.Color.WHITE,
        outlineWidth: 1.5,
        disableDepthTestDistance: Number.POSITIVE_INFINITY
      },
      label: showLabel && pt.label
        ? {
          text: pt.label,
          font: '12px sans-serif',
          fillColor: Cesium.Color.WHITE,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 2,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          pixelOffset: new Cesium.Cartesian2(0, -14),
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
          showBackground: true,
          backgroundColor: new Cesium.Color(0, 0, 0, 0.5)
        }
        : undefined
    })
    entity._customData = pt.data ?? pt
    entity._layerType = id
  })

  viewer.value.scene.requestRender()
}

// ─── 公开：线图层 ─────────────────────────────────────────────────────────────
/**
 * @param {string} id
 * @param {Array}  lines  [{ coordinates: [[lng,lat],...], label?, color?, width?, data? }, ...]
 *                 或者直接传 [[lng,lat],...] 代表单条线
 * @param {Object} options  { color, width, clampToGround }
 */
const addLineLayer = async (id, lines, options = {}) => {
  if (!viewer.value || !lines?.length) return
  const ds = await _ensureLayer(id)
  ds.entities.removeAll()

  const {
    color = '#2080ff',
    width = 3,
    clampToGround = true
  } = options

  const cesiumColor = Cesium.Color.fromCssColorString(color)

  // 支持直接传坐标数组（单线）或多线数组
  const lineArr = Array.isArray(lines[0]) ? [{ coordinates: lines }] : lines

  lineArr.forEach((line) => {
    const coords = line.coordinates ?? line
    if (!coords?.length) return

    const positions = coords.map(([lng, lat]) =>
      Cesium.Cartesian3.fromDegrees(lng, lat)
    )

    const entity = ds.entities.add({
      polyline: {
        positions,
        width: line.width ?? width,
        material: new Cesium.ColorMaterialProperty(
          line.color ? Cesium.Color.fromCssColorString(line.color) : cesiumColor
        ),
        clampToGround
      }
    })
    entity._customData = line.data ?? line
    entity._layerType = id
  })

  viewer.value.scene.requestRender()
}

// ─── 公开：面图层 ─────────────────────────────────────────────────────────────
/**
 * @param {string} id
 * @param {Array}  polygons  [{ coordinates: [[lng,lat],...], color?, outlineColor?, data? }, ...]
 *                 或直接传 [[lng,lat],...] 代表单个多边形外环
 * @param {Object} options  { fillColor, outlineColor, alpha, outline }
 */
const addPolygonLayer = async (id, polygons, options = {}) => {
  if (!viewer.value || !polygons?.length) return
  const ds = await _ensureLayer(id)
  ds.entities.removeAll()

  const {
    fillColor = '#24D28F',
    outlineColor = '#24D28F',
    alpha = 0.25,
    outline = true,
    clampToGround = true
  } = options

  const polyArr = Array.isArray(polygons[0]?.[0]) ? [{ coordinates: polygons[0] }] : polygons

  polyArr.forEach((poly) => {
    const coords = poly.coordinates ?? poly
    if (!coords?.length) return

    const hierarchy = new Cesium.PolygonHierarchy(
      coords.map(([lng, lat]) => Cesium.Cartesian3.fromDegrees(lng, lat))
    )

    const fc = poly.color
      ? Cesium.Color.fromCssColorString(poly.color).withAlpha(alpha)
      : Cesium.Color.fromCssColorString(fillColor).withAlpha(alpha)

    const oc = poly.outlineColor
      ? Cesium.Color.fromCssColorString(poly.outlineColor)
      : Cesium.Color.fromCssColorString(outlineColor)

    const entity = ds.entities.add({
      polygon: {
        hierarchy,
        material: new Cesium.ColorMaterialProperty(fc),
        outline,
        outlineColor: oc,
        outlineWidth: 2,
        classificationType: clampToGround
          ? Cesium.ClassificationType.TERRAIN
          : Cesium.ClassificationType.NONE
      }
    })
    entity._customData = poly.data ?? poly
    entity._layerType = id
  })

  viewer.value.scene.requestRender()
}

// ─── 公开：移除图层 ───────────────────────────────────────────────────────────
const removeLayer = (id) => {
  if (!viewer.value) return
  const ds = layerRegistry.get(id)
  if (!ds) return
  viewer.value.dataSources.remove(ds, true)
  layerRegistry.delete(id)
  viewer.value.scene.requestRender()
}

// ─── 公开：清空图层内容（保留图层） ──────────────────────────────────────────
const clearLayer = (id) => {
  const ds = layerRegistry.get(id)
  if (!ds) return
  ds.entities.removeAll()
  viewer.value?.scene.requestRender()
}

// ─── 公开：清空所有图层 ───────────────────────────────────────────────────────
const clearAllLayers = () => {
  if (!viewer.value) return
  layerRegistry.forEach((ds) => {
    viewer.value.dataSources.remove(ds, true)
  })
  layerRegistry.clear()
  viewer.value.scene.requestRender()
}

// ─── 公开：图层显隐 ───────────────────────────────────────────────────────────
const toggleLayerVisible = (id, visible) => {
  const ds = layerRegistry.get(id)
  if (!ds) return
  ds.show = visible
  viewer.value?.scene.requestRender()
}

// ─── 公开：飞行到图层 ─────────────────────────────────────────────────────────
const flyToLayer = (id) => {
  if (!viewer.value) return
  const ds = layerRegistry.get(id)
  if (!ds || ds.entities.values.length === 0) return
  viewer.value.zoomTo(ds)
}

// ─── 公开：飞行到坐标 ─────────────────────────────────────────────────────────
const flyToPosition = (lng, lat, height = 50000) => {
  if (!viewer.value) return
  viewer.value.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(lng, lat, height),
    duration: 1.5
  })
}

// ─── 公开：触发重绘（响应父容器尺寸变化） ────────────────────────────────────
const resizeMapView = () => {
  if (!viewer.value) return
  viewer.value.resize()
  viewer.value.scene.requestRender()
}

// ─── 兼容 TdMap：addMarkerFan ─────────────────────────────────────────────────
const COMPAT_ICON_COLOR = {
  fan: '#409eff',
  fan1: '#409eff',
  booster: '#faad14',
  tower: '#52c41a',
  tower1: '#52c41a',
  subStation: '#ff4d4f'
}

const addMarkerFan = async (markerData, type = 'fan', key) => {
  if (!markerData?.length) return
  const layerId = key ?? `compat_${type}`
  const color = COMPAT_ICON_COLOR[type] || '#409eff'
  const points = markerData
    .filter((item) => item.longitude && item.latitude)
    .map((item) => ({
      lng: item.longitude,
      lat: item.latitude,
      label: item.info || item.name || '',
      data: item
    }))
  await addPointLayer(layerId, points, { color: Cesium.Color.fromCssColorString(color), size: 14 })
}

// ─── 兼容 TdMap：addPolygon ───────────────────────────────────────────────────
const addPolygon = async (pointData, type = 'polygon', key) => {
  if (!pointData?.length) return
  const layerId = key ?? `compat_${type}`

  // pointData 格式：[[polygon1: [[lng,lat],...]], [polygon2...]]
  const polygons = pointData.map((ring) => ({ coordinates: ring }))
  await addPolygonLayer(layerId, polygons, { fillColor: '#24D28F', outlineColor: '#24D28F' })
}

// ─── 兼容 TdMap：removeOverlaysByType ────────────────────────────────────────
const removeOverlaysByType = (type, key) => {
  const layerId = key ?? `compat_${type}`
  clearLayer(layerId)
}

// ─── 公开：获取原生 Viewer ────────────────────────────────────────────────────
const getViewer = () => viewer.value

// ─── 生命周期 ─────────────────────────────────────────────────────────────────
onMounted(() => {
  initViewer()
})

onBeforeUnmount(() => {
  // 1. 销毁点击事件处理器
  if (eventHandler) {
    eventHandler.destroy()
    eventHandler = null
  }

  // 2. 清理图层注册表（DataSource 会随 viewer 销毁）
  layerRegistry.clear()

  // 3. 销毁 Cesium Viewer（释放 WebGL context、worker 线程、内存）
  if (viewer.value && !viewer.value.isDestroyed()) {
    viewer.value.destroy()
    viewer.value = null
  }
})

// ─── Expose ───────────────────────────────────────────────────────────────────
defineExpose({
  addPointLayer,
  addLineLayer,
  addPolygonLayer,
  removeLayer,
  clearLayer,
  clearAllLayers,
  toggleLayerVisible,
  flyToLayer,
  flyToPosition,
  resizeMapView,
  addMarkerFan,
  addPolygon,
  removeOverlaysByType,
  getViewer
})
</script>

<style scoped>
.cesium-map-container {
  position: relative;
  width: 100%;
  overflow: hidden;
  background: #000;
}

.cesium-viewer-inner {
  width: 100%;
  height: 100%;
}

/* 覆盖 Cesium 默认样式，去掉黑色背景闪烁 */
:deep(.cesium-widget canvas) {
  width: 100% !important;
  height: 100% !important;
}

/* ─── 自定义信息弹窗 ─────────────────────────────────────── */
.cs-info-window {
  position: absolute;
  z-index: 1000;
  min-width: 240px;
  background: rgba(20, 30, 48, 0.95);
  border: 1px solid rgba(64, 158, 255, 0.5);
  border-radius: 8px;
  padding: 16px;
  color: #fff;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
  pointer-events: auto;
  backdrop-filter: blur(8px);
}

.cs-info-close {
  position: absolute;
  top: 8px;
  right: 10px;
  background: transparent;
  border: none;
  color: #aaa;
  font-size: 18px;
  cursor: pointer;
  line-height: 1;
}

.cs-info-close:hover {
  color: #fff;
}

.cs-info-title {
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 6px;
  padding-right: 20px;
  color: #fff;
}

.cs-info-address {
  font-size: 12px;
  color: #adb5bd;
  margin-bottom: 6px;
  line-height: 1.5;
}

.cs-info-status {
  font-size: 13px;
  color: #52c41a;
  margin-bottom: 12px;
}

.cs-info-buttons {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.cs-btn {
  flex: 1;
  min-width: 70px;
  height: 30px;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  background: transparent;
  color: #fff;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}

.cs-btn:hover:not(.disabled) {
  border-color: #409eff;
  color: #409eff;
  background: rgba(64, 158, 255, 0.1);
}

.cs-btn-primary {
  background: #409eff;
  border-color: #409eff;
}

.cs-btn-primary:hover {
  background: #66b1ff !important;
  border-color: #66b1ff !important;
  color: #fff !important;
}

.cs-btn.disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
</style>
