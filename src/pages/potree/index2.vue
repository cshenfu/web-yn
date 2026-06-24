<template>
  <div class="potree_container" style="position: absolute; width: 100%; height: 100%; left: 0; top: 0">
    <div class="potree-head-wrapper">
      <Head
        title="风电场施工数字孪生平台"
        tag-text="可视化平台"
        theme="visualization"
        :menus="potreeMenus"
        :active-key="activePotreeMenu"
        @menu-click="handlePotreeMenuClick"
      />
    </div>

    <div class="select-btn">
      <div class="select-item">
        <img class="select-icon" src="@/assets/img/icon/road-icon.png" alt="路段">
        <span class="select-label">路段名称</span>
        <el-select v-model="selectedRoad" placeholder="请选择路段名称" :loading="roadLoading" clearable @change="onRoadChange" class="select-control">
          <el-option v-for="item in roadOptions" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
      </div>

      <div class="select-item">
        <img class="select-icon" src="@/assets/img/icon/gongxu-icon.png" alt="工序">
        <span class="select-label">施工工序</span>
        <el-select v-model="selectedProcess" placeholder="请选择施工工序" :disabled="!selectedRoad" clearable @change="onProcessChange" class="select-control">
          <el-option v-for="item in processOptions" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
      </div>

      <div class="select-item">
        <img class="select-icon" src="@/assets/img/icon/duibi-icon.png" alt="指标">
        <span class="select-label">对比指标</span>
        <el-select v-model="selectedIndicator" placeholder="请选择对比指标" :disabled="!selectedProcess" clearable @change="onIndicatorChange" class="select-control">
          <el-option v-for="item in indicatorOptions" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
      </div>
    </div>

    <EarthworkPanel
      :visible="panelVisible"
      :road-name="selectedRoad"
      :tasks="filteredTasks"
      :indicator-label="selectedIndicatorLabel"
      @close="closePanel"
    />

    <!-- 土方区域标签 -->
    <div v-if="zoneTag.visible" class="zone-tag" :style="{ left: zoneTag.x + 'px', top: zoneTag.y + 'px' }">
      <span class="zone-tag__bar" :style="{ background: zoneTag.type === 'fill' ? '#3B82F6' : '#EF4444' }"></span>
      <div class="zone-tag__content">
        <span class="zone-tag__label">{{ zoneTag.label }}</span>
        <span class="zone-tag__area">{{ zoneTag.area }} m²</span>
      </div>
    </div>

    <!-- 道路中心线图例（选中 center_offset 时显示）-->
    <div v-if="centerLegendVisible" class="center-line-legend">
      <div class="legend-title">中心线对比</div>
      <div class="legend-item">
        <span class="legend-dot" style="background:#FF0000"></span>
        <span>施工道路中心线（实测）</span>
      </div>
      <div class="legend-item">
        <span class="legend-dot" style="background:#0000FF"></span>
        <span>设计道路中心线</span>
      </div>
      <div v-if="centerOffsetStat" class="legend-stat">
        <div class="stat-row">
          <span class="stat-label">实测长度</span>
          <span class="stat-val">{{ centerOffsetStat.surveypointLength }} m</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">设计长度</span>
          <span class="stat-val">{{ centerOffsetStat.designValue }} m</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">偏移量</span>
          <span class="stat-val" :style="{ color: centerOffsetStat.deviationValue < 0 ? '#EF4444' : '#22C55E' }">
            {{ centerOffsetStat.deviationValue }} m
          </span>
        </div>
        <div class="stat-row">
          <span class="stat-label">合格状态</span>
          <span class="stat-val" :style="{ color: centerOffsetStat.surveypointStatus === '合格' ? '#22C55E' : '#EF4444' }">
            {{ centerOffsetStat.surveypointStatus }}
          </span>
        </div>
      </div>
    </div>

    <!-- 宽度信息弹窗 -->
    <WidthInfoPopup
      :visible="widthPopup.visible"
      :x="widthPopup.x"
      :y="widthPopup.y"
      :color="widthPopup.color"
      :surveypointName="widthPopup.surveypointName"
      :surveypointStatus="widthPopup.surveypointStatus"
      :surveypointWidth="widthPopup.surveypointWidth"
      :designValue="widthPopup.designValue"
      :deviationValue="widthPopup.deviationValue"
      @close="closeWidthPopup"
    />

    <div id="potree_render_area"></div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import * as THREE from 'three'
import * as api from '@/api/modules/pointcloud'
import EarthworkPanel from '@/components/earthwork-panel/index2.vue'
import WidthInfoPopup from '@/components/width-info-popup/index.vue'
import Head from '@/layout/components/Head.vue'
import { addPolygonHighlight, removePolygonHighlight } from '@/utils/potreeHighlight.js'
import {
  waitForPointCloudReady,
  buildWidthMeasures,
  disposeWidthMeasures,
  hitTestWidthMeasures,
} from '@/utils/potreeWidthUtils.js'
import { useRoute, useRouter } from 'vue-router'
import { MOCK_DATA,ROAD_WIDTH_MOCK,CENTER_OFFSET_MOCK } from '@/mock/mock.js'

const route  = useRoute()
const router = useRouter()

// ─────────────────────────────────────────────────────────────
// 常量
// ─────────────────────────────────────────────────────────────
const POINT_BUDGET = 500_000
const LRU_KEEP_PTS = 400_000
const LRU_CLEAN_MS = 8_000

// ── head ──────────────────────────────────────────────────────
const activePotreeMenu = ref('overview')

const potreeMenus = [
  { name: '数据总览', key: 'overview' },
  { name: '道路工程', key: 'road'     },
  { name: '风机基础', key: 'fanBase'  },
  { name: '吊装平台', key: 'lifting'  },
  { name: '升压站',   key: 'booster'  },
]

const handlePotreeMenuClick = (item) => {
  activePotreeMenu.value = item.key
  const handlers = {
    overview: () => router.push('/cesium'),
    road:     () => console.log('点云：道路工程'),
    fanBase:  () => console.log('点云：风机基础'),
    lifting:  () => console.log('点云：吊装平台'),
    booster:  () => console.log('点云：升压站'),
  }
  handlers[item.key]?.()
}

// ── Potree 实例与状态 ─────────────────────────────────────────
let viewer            = null
let currentPointCloud = null
let shapeNode         = null
let polygonPoints     = []

let _preparedZones     = null
let _zoneClickHandler  = null
let _mouseDownHandler  = null
let _visibilityHandler = null
let _lruCleanupTimer   = null

// ── 面板 ──────────────────────────────────────────────────────
const panelVisible        = ref(false)
const panelLoading        = ref(false)
const currentZone         = ref(null)
const centerLegendVisible = ref(false)
const centerOffsetStat    = ref(null)

const pointCloudPath = ref('http://172.16.13.146:7979/clouds/demo/cloud.js')
const pointCloudName = ref('lion')
const pointCloudShp  = ref('http://172.16.14.94:7979/clouds/testz.shp')
const pointArr  = ref(null)
const tiffArr   = ref(null)
const mockData  = ref([])
let sceneGroundZ = 0

// ── 下拉框 ────────────────────────────────────────────────────
const roadLoading       = ref(false)
const selectedRoad      = ref(null)
const selectedProcess   = ref(null)
const selectedIndicator = ref(null)

// ── 区域标签（土方用） ────────────────────────────────────────
let _zoneTagCenter = null
let _zoneTagAnimId = null
let _downX = 0, _downY = 0

const zoneTag = ref({ visible: false, x: 0, y: 0, type: '', label: '', area: 0 })

const _mouseDown = (e) => { _downX = e.clientX; _downY = e.clientY }

// ── 宽度线段 ──────────────────────────────────────────────────
let widthMeasures      = []
let _widthClickHandler = null
let _widthDownHandler  = null
let _widthDownX = 0, _widthDownY = 0

const widthPopup = ref({
  visible: false, x: 0, y: 0,
  color: '#00FF00',
  surveypointName: '', surveypointStatus: '',
  surveypointWidth: null, designValue: null, deviationValue: null,
})

const closeWidthPopup = () => { widthPopup.value.visible = false }

// ── 道路中心线对象 ────────────────────────────────────────────
let _centerLineObjects = []

// ─────────────────────────────────────────────────────────────
// 工具函数
// ─────────────────────────────────────────────────────────────
const calcCentroid3D = (coords) => {
  let x = 0, y = 0, z = 0
  for (const [cx, cy, cz] of coords) { x += cx; y += cy; z += cz }
  return new THREE.Vector3(x / coords.length, y / coords.length, z / coords.length)
}

const project = (v3, cam, w, h) => {
  const p = v3.clone().project(cam)
  return { x: (p.x + 1) * 0.5 * w, y: (1 - p.y) * 0.5 * h, behind: p.z > 1 }
}

const pip2D = (pts, mx, my) => {
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const { x: xi, y: yi } = pts[i]
    const { x: xj, y: yj } = pts[j]
    if (((yi > my) !== (yj > my)) && mx < (xj - xi) * (my - yi) / (yj - yi) + xi)
      inside = !inside
  }
  return inside
}

const transJsonData  = (json) => JSON.parse(json)
const buildMetadataUrl = (localPath, type) => {
  const baseUrl = 'http://172.16.12.155:9821/huadian'
  const key = 'huadian/'
  const idx = localPath.indexOf(key)
  if (idx === -1) return `${baseUrl}/metadata.json`
  const sub = localPath.slice(idx + key.length)
  return type === 'shp' ? `${baseUrl}/${sub}` : `${baseUrl}/${sub}/metadata.json`
}

// ── 标签跟踪 ──────────────────────────────────────────────────
const startZoneTagTracking = (center) => {
  _zoneTagCenter = center
  stopZoneTagTracking()
  const tick = () => {
    if (!viewer || !zoneTag.value.visible || !_zoneTagCenter) return
    const cam = viewer.scene.getActiveCamera?.() ?? viewer.scene.camera
    if (!cam) return
    cam.updateMatrixWorld(true)
    const gl = viewer.renderer.domElement
    const r  = gl.getBoundingClientRect()
    const p  = project(_zoneTagCenter, cam, r.width, r.height)
    if (!p.behind) { zoneTag.value.x = p.x; zoneTag.value.y = p.y - 90 }
    _zoneTagAnimId = requestAnimationFrame(tick)
  }
  _zoneTagAnimId = requestAnimationFrame(tick)
}

const stopZoneTagTracking = () => {
  if (_zoneTagAnimId != null) { cancelAnimationFrame(_zoneTagAnimId); _zoneTagAnimId = null }
}

// ─────────────────────────────────────────────────────────────
// 计算属性
// ─────────────────────────────────────────────────────────────
const roadOptions = computed(() => {
  if (!Array.isArray(mockData.value)) return []
  const seen = new Set()
  return mockData.value.reduce((acc, item) => {
    if (!seen.has(item.roadName)) {
      seen.add(item.roadName)
      acc.push({ label: item.roadName, value: item.roadName })
    }
    return acc
  }, [])
})

const processOptions = computed(() => {
  if (!selectedRoad.value || !Array.isArray(mockData.value)) return []
  const seen = new Set()
  return mockData.value.reduce((acc, item) => {
    if (item.roadName !== selectedRoad.value) return acc
    if (!seen.has(item.processCode)) {
      seen.add(item.processCode)
      acc.push({ label: item.processName, value: item.processCode })
    }
    return acc
  }, [])
})

const indicatorOptions = [
  { label: '宽度',       value: 'road_width'   },
  { label: '道路中心线', value: 'center_offset' },
]

const selectedIndicatorLabel = computed(() =>
  indicatorOptions.find(o => o.value === selectedIndicator.value)?.label ?? ''
)

const filteredTasks = computed(() => {
  if (!selectedRoad.value || !selectedProcess.value || !Array.isArray(mockData.value)) return []
  return mockData.value.filter(
    item => item.roadName === selectedRoad.value && item.processCode === selectedProcess.value
  )
})

// ─────────────────────────────────────────────────────────────
// 下拉框事件
// ─────────────────────────────────────────────────────────────
const onRoadChange = (val) => {
  selectedProcess.value   = null
  selectedIndicator.value = null
  clearWidthLines()
  clearCenterLines()
  if (!val) { unloadPointCloud(); return }
  if (!Array.isArray(mockData.value)) return
  const tasks = mockData.value.filter(item => item.roadName === val)
  if (tasks.length) {
    const t = tasks.find(t => t.fileCount === 1)
    if (t) {
      try {
        const d = transJsonData(t.callbackDataJson)
        if (d?.outputFiles?.[1]) pointCloudPath.value = buildMetadataUrl(d.outputFiles[1], 'pointcloud')
      } catch (e) { console.warn('[onRoadChange]', e) }
    }
  }
}

const onProcessChange = () => {
  selectedIndicator.value = null
  clearWidthLines()
  clearCenterLines()
}

const onIndicatorChange = async (val) => {
  clearWidthLines()
  clearCenterLines()
  panelVisible.value        = false
  centerLegendVisible.value = false
  centerOffsetStat.value    = null

  if (!val) return

  if (val === 'road_width') {
    panelVisible.value = true
    loadWidthLines(ROAD_WIDTH_MOCK.geojson)

  } else if (val === 'center_offset') {
    // 施工中心线（红）+ 设计中心线（蓝）同时渲染
    loadCenterLines(CENTER_OFFSET_MOCK.geojson)
    centerLegendVisible.value = true
    const surveyFeature = CENTER_OFFSET_MOCK.geojson.features[0]
    centerOffsetStat.value = surveyFeature?.properties ?? null

  } else {
    loadPointCloud()
    panelVisible.value = true
    await getDiffData()
    setupZoneClick()
  }
}

// ─────────────────────────────────────────────────────────────
// 数据获取
// ─────────────────────────────────────────────────────────────
const getMountedData = async () => {
  roadLoading.value = true
  try {
    // TODO: 接口就绪后替换为 api 调用
    mockData.value = MOCK_DATA
  } catch (err) {
    console.error('[getMountedData]', err)
    mockData.value = []
  } finally {
    roadLoading.value = false
  }
}

const getDiffData = async () => {
  try {
    const res = await api.getDiffData({ projectId: 100888, simplifyTolerance: 0.1, outputEPSG: 4543 })
    tiffArr.value = res.data
  } catch (err) { console.error('[getDiffData]', err) }
}

// ─────────────────────────────────────────────────────────────
// 面板
// ─────────────────────────────────────────────────────────────
const closePanel = () => {
  panelVisible.value      = false
  panelLoading.value      = false
  currentZone.value       = null
  selectedIndicator.value = null
  stopZoneTagTracking()
  _zoneTagCenter = null
}

// ─────────────────────────────────────────────────────────────
// 宽度线段：加载与清理
// ─────────────────────────────────────────────────────────────
const loadWidthLines = async (geojson) => {
  if (!viewer || !geojson?.features?.length) return

  await waitForPointCloudReady(5000)
  if (!viewer) return

  widthMeasures = buildWidthMeasures(geojson, viewer, sceneGroundZ, 3, 0.5)

  const gl = viewer.renderer.domElement

  _widthDownHandler = (e) => { _widthDownX = e.clientX; _widthDownY = e.clientY }
  gl.addEventListener('mousedown', _widthDownHandler)

  _widthClickHandler = (e) => {
    const dx = e.clientX - _widthDownX
    const dy = e.clientY - _widthDownY
    if (Math.sqrt(dx * dx + dy * dy) > 5) return

    const cam = viewer.scene.getActiveCamera?.() ?? viewer.scene.camera
    if (!cam) return
    cam.updateMatrixWorld(true)

    const rect  = gl.getBoundingClientRect()
    const props = hitTestWidthMeasures(
      widthMeasures,
      e.clientX - rect.left,
      e.clientY - rect.top,
      cam, rect,
    )

    if (props) {
      widthPopup.value = {
        visible:           true,
        x:                 e.clientX,
        y:                 e.clientY,
        color:             props.color             ?? '#00FF00',
        surveypointName:   props.surveypointName   ?? '',
        surveypointStatus: props.surveypointStatus ?? '',
        surveypointWidth:  props.surveypointWidth  ?? null,
        designValue:       props.designValue       ?? null,
        deviationValue:    props.deviationValue    ?? null,
      }
    } else {
      closeWidthPopup()
    }
  }
  gl.addEventListener('click', _widthClickHandler)

  // 3 秒后静默重建贴地版本
  setTimeout(async () => {
    if (!viewer || !geojson?.features?.length) return
    await waitForPointCloudReady(3000)
    if (!viewer) return
    disposeWidthMeasures(widthMeasures, viewer)
    widthMeasures = buildWidthMeasures(geojson, viewer, sceneGroundZ, 3, 0.5)
  }, 3000)
}

const clearWidthLines = () => {
  const gl = viewer?.renderer?.domElement
  if (gl) {
    if (_widthClickHandler) gl.removeEventListener('click',     _widthClickHandler)
    if (_widthDownHandler)  gl.removeEventListener('mousedown', _widthDownHandler)
  }
  _widthClickHandler = null
  _widthDownHandler  = null
  disposeWidthMeasures(widthMeasures, viewer)
  widthMeasures = []
  closeWidthPopup()
}

// ─────────────────────────────────────────────────────────────
// 道路中心线：加载与清理
// 坐标已含精确 Z 高程，直接使用，无需地形采样
// ─────────────────────────────────────────────────────────────
const loadCenterLines = (geojson) => {
  if (!viewer || !geojson?.features?.length) return
  clearCenterLines()

  for (const feature of geojson.features) {
    const coords = feature.geometry?.coordinates
    if (!coords?.length) continue

    const colorHex = feature.properties?.color ?? '#FFFFFF'

    const measure = new Potree.Measure()
    measure.showDistances   = false
    measure.showArea        = false
    measure.closed          = false
    measure.showAngles      = false
    measure.showCoordinates = false
    measure.color           = new THREE.Color(colorHex)

    for (const [x, y, z] of coords) {
      measure.addMarker(new THREE.Vector3(x, y, z))
    }

    // 隐藏顶点标记球，只保留连线
    const spheres = measure.spheres ?? measure.marks ?? []
    for (const s of spheres) { s.visible = false }

    viewer.scene.addMeasurement(measure)
    _centerLineObjects.push({ measure, featureProps: feature.properties ?? {} })
  }
}

const clearCenterLines = () => {
  for (const { measure } of _centerLineObjects) {
    viewer?.scene?.removeMeasurement?.(measure)
  }
  _centerLineObjects = []
}

// ─────────────────────────────────────────────────────────────
// 区域点击（土方用）
// ─────────────────────────────────────────────────────────────
const setupZoneClick = () => {
  const zones = tiffArr.value?.cutFillZones
  if (!viewer || !zones?.length || !currentPointCloud) return

  _preparedZones = zones.map(zone => ({
    ...zone,
    rings: zone.geometry.coordinates.map(ring =>
      ring.map(([lon, lat, ele]) => new THREE.Vector3(lon, lat, ele))
    ),
  }))

  const gl = viewer.renderer.domElement
  _mouseDownHandler = _mouseDown
  gl.addEventListener('mousedown', _mouseDownHandler)

  _zoneClickHandler = (e) => {
    const dx = e.clientX - _downX, dy = e.clientY - _downY
    if (Math.sqrt(dx * dx + dy * dy) > 5) return
    if (!viewer || !_preparedZones) return
    const cam = viewer.scene.getActiveCamera?.() ?? viewer.scene.camera
    if (!cam) return
    cam.updateMatrixWorld(true)
    const r  = gl.getBoundingClientRect()
    const mx = e.clientX - r.left, my = e.clientY - r.top
    let hit = false
    for (const zone of _preparedZones) {
      const outerPts = zone.rings[0].map(v => project(v, cam, r.width, r.height))
      if (outerPts.every(p => p.behind)) continue
      if (!hit) {
        removePolygonHighlight({ viewer, name: 'zone_highlight' })
        zoneTag.value.visible = false
        stopZoneTagTracking()
        _zoneTagCenter = null
        currentZone.value = null
      }
      if (!pip2D(outerPts, mx, my)) continue
      let inHole = false
      for (let h = 1; h < zone.rings.length; h++) {
        if (pip2D(zone.rings[h].map(v => project(v, cam, r.width, r.height)), mx, my)) {
          inHole = true; break
        }
      }
      if (!inHole) {
        hit = true
        removePolygonHighlight({ viewer, name: 'zone_highlight' })
        addPolygonHighlight({ viewer, THREE, points: zone.geometry.coordinates[0], color: 0x33ff33, opacity: 0, borderZ: 2452, name: 'zone_highlight' })
        currentZone.value = { id: zone.id, type: zone.type, area: zone.area, label: zone.label, color: zone.color }
        startZoneTagTracking(calcCentroid3D(zone.geometry.coordinates[0]))
        zoneTag.value = { ...zoneTag.value, visible: true, area: zone.area, type: zone.type, label: zone.type === 'cut' ? '挖方' : '填方' }
        panelVisible.value = true
        break
      }
    }
  }
  gl.addEventListener('click', _zoneClickHandler)
}


// 清楚道路中心线
const clearZoneClick = () => {
  if (viewer?.renderer?.domElement) {
    if (_zoneClickHandler) viewer.renderer.domElement.removeEventListener('click',     _zoneClickHandler)
    if (_mouseDownHandler) viewer.renderer.domElement.removeEventListener('mousedown', _mouseDownHandler)
  }
  _zoneClickHandler = null
  _mouseDownHandler = null
  _preparedZones    = null
}

// ─────────────────────────────────────────────────────────────
// LRU 内存管理
// ─────────────────────────────────────────────────────────────
const evictOldBinNodes = (keepPoints = LRU_KEEP_PTS) => {
  if (typeof Potree === 'undefined' || !Potree.lru) return
  let node = Potree.lru.last
  while (node && Potree.lru.numPoints > keepPoints) {
    const prev = node.prev
    const geom = node.geometryNode
    if (geom) {
      const pts = geom.numPoints ?? 0
      if (geom.geometry) { geom.geometry.dispose(); geom.geometry = null }
      geom.loaded = false
      Potree.lru.numPoints = Math.max(0, Potree.lru.numPoints - pts)
      if (node.prev) node.prev.next = node.next
      if (node.next) node.next.prev = node.prev
      if (Potree.lru.first === node) Potree.lru.first = node.next
      if (Potree.lru.last  === node) Potree.lru.last  = node.prev
      if (geom.id && Potree.lru.items) delete Potree.lru.items[geom.id]
    }
    node = prev
  }
}

const flushBinCache = () => {
  if (typeof Potree === 'undefined' || !Potree.lru) return
  let node = Potree.lru.first
  while (node) {
    const next = node.next
    const geom = node.geometryNode
    if (geom) {
      if (geom.geometry) { geom.geometry.dispose(); geom.geometry = null }
      geom.loaded = false
    }
    node = next
  }
  Potree.lru.numPoints = 0
  Potree.lru.first     = null
  Potree.lru.last      = null
  Potree.lru.items     = {}
  if (viewer) {
    viewer.setPointBudget(0)
    requestAnimationFrame(() => viewer?.setPointBudget(POINT_BUDGET))
  }
}

const startLruCleanup = () => {
  stopLruCleanup()
  _lruCleanupTimer = setInterval(() => evictOldBinNodes(LRU_KEEP_PTS), LRU_CLEAN_MS)
}

const stopLruCleanup = () => {
  if (_lruCleanupTimer) { clearInterval(_lruCleanupTimer); _lruCleanupTimer = null }
}

// ─────────────────────────────────────────────────────────────
// 点云加载 / 卸载
// ─────────────────────────────────────────────────────────────
const loadPointCloud = (onReady) => {
  if (!viewer || !pointCloudPath.value) return
  if (currentPointCloud) unloadPointCloud()

  Potree.loadPointCloud('http://172.16.13.146:7979/clouds/newafter/cloud.js', pointCloudName.value, async e => {
    currentPointCloud = e.pointcloud
    viewer.scene.addPointCloud(currentPointCloud)
    const mat = currentPointCloud.material
    mat.size = 1
    mat.pointSizeType = Potree.PointSizeType.ADAPTIVE
    viewer.fitToScreen()
    startLruCleanup()

    const worldBb = currentPointCloud.boundingBox
      ?.clone()
      .applyMatrix4(currentPointCloud.matrixWorld)
    if (worldBb) sceneGroundZ = worldBb.min.z

    if (selectedIndicator.value && tiffArr.value) setupZoneClick()
    onReady?.()
  })
}

const unloadPointCloud = () => {
  if (!viewer) return
  clearZoneClick()
  clearWidthLines()
  clearCenterLines()
  stopLruCleanup()

  viewer.scene.pointclouds.forEach(pc => {
    if (pc.material) pc.material.dispose()
    viewer.scene.scenePointCloud.remove(pc)
  })
  viewer.scene.pointclouds = []

  flushBinCache()

  if (shapeNode) { viewer.scene.scene.remove(shapeNode); shapeNode = null }
  currentPointCloud = null
}

// ─────────────────────────────────────────────────────────────
// 生命周期
// ─────────────────────────────────────────────────────────────
onMounted(async () => {
  const el = document.getElementById('potree_render_area')
  if (!el) return

  viewer = new Potree.Viewer(el)
  viewer.setEDLEnabled(true)
  viewer.setFOV(60)
  viewer.setPointBudget(POINT_BUDGET)
  viewer.loadSettingsFromURL()
  viewer.setBackground('none')
  viewer.scene.scene.background = new THREE.Color(0x69b1f0)

  if (typeof Potree !== 'undefined' && Potree.Global) {
    Potree.Global.maxNodesLoading = 4
  }

  _visibilityHandler = () => {
    if (!viewer) return
    document.hidden ? viewer.pause?.() : viewer.resume?.()
  }
  document.addEventListener('visibilitychange', _visibilityHandler)

  await getMountedData()

  // 加载点云，就绪后根据当前选中指标叠加对应图层
  loadPointCloud(() => {
    const ind = selectedIndicator.value
    if (ind === 'road_width')         loadWidthLines(ROAD_WIDTH_MOCK.geojson)
    else if (ind === 'center_offset') loadCenterLines(CENTER_OFFSET_MOCK.geojson)
  })
})

onUnmounted(() => {
  clearZoneClick()
  clearWidthLines()
  clearCenterLines()
  stopZoneTagTracking()
  stopLruCleanup()
  if (currentPointCloud) unloadPointCloud()
  if (_visibilityHandler) {
    document.removeEventListener('visibilitychange', _visibilityHandler)
    _visibilityHandler = null
  }
  viewer?.renderer?.dispose?.()
  viewer = null
})
</script>

<style scoped>
.zone-tag {
  position: absolute;
  z-index: 2000;
  display: flex;
  align-items: stretch;
  background: rgba(15, 23, 42, 0.88);
  border-radius: 6px;
  overflow: hidden;
  backdrop-filter: blur(6px);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
  pointer-events: none;
  min-width: 120px;
  transform: translateX(-50%);
  white-space: nowrap;
}
.zone-tag__bar     { width: 4px; flex-shrink: 0; }
.zone-tag__content { display: flex; flex-direction: column; gap: 2px; padding: 8px 12px; }
.zone-tag__label   { font-size: 13px; font-weight: 600; color: #f1f5f9; line-height: 1.2; }
.zone-tag__area    { font-size: 12px; color: #94a3b8; line-height: 1.2; }

.potree_container { width: 100%; height: 100%; }
:deep(#potree_render_area) {
  width: 100%;
  height: 100%;
  background-color: rgba(255, 255, 255, 0.8) !important;
}

.select-btn {
  position: absolute;
  top: 75px;
  z-index: 1000;
  display: flex;
  gap: 12px;
  padding: 10px 16px;
  border-radius: 8px;
}
.select-item {
  width: 226px;
  padding: 5px;
  display: flex;
  align-items: center;
  gap: 6px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.7);
}
.select-icon  { width: 20px; height: 20px; object-fit: contain; flex-shrink: 0; }
.select-label { font-size: 14px; color: #333; white-space: nowrap; flex-shrink: 0; }
.select-control { flex: 1; }
.select-btn :deep(.el-select)         { width: 100%; }
.select-btn :deep(.el-input__wrapper) { background: transparent; border: none; box-shadow: none; }
.select-btn :deep(.el-input__inner)   { color: #333; }
.select-btn :deep(.el-input__inner::placeholder) { color: #999; }
.select-btn :deep(.el-select__caret) { color: #666; }

.potree-page    { width: 100%; height: 100vh; overflow: hidden; }
.potree-content { height: calc(100vh - 80px); }
.potree-head-wrapper {
  position: absolute;
  left: 0; top: 0;
  z-index: 9999;
  width: 100%;
  height: 80px;
}

/* ── 道路中心线图例浮层 ─────────────────────────────────────── */
.center-line-legend {
  position: absolute;
  right: 20px;
  bottom: 40px;
  z-index: 999;
  min-width: 200px;
  padding: 12px 16px;
  background: rgba(10, 20, 40, 0.82);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 8px;
  color: #e8eaf0;
  font-size: 13px;
  backdrop-filter: blur(6px);
}
.legend-title {
  font-size: 14px;
  font-weight: 600;
  color: #fff;
  margin-bottom: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba(255,255,255,0.15);
}
.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}
.legend-dot {
  display: inline-block;
  width: 24px;
  height: 3px;
  border-radius: 2px;
  flex-shrink: 0;
}
.legend-stat {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid rgba(255,255,255,0.15);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.stat-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.stat-label { color: rgba(255,255,255,0.55); }
.stat-val   { font-weight: 500; color: #fff; }
</style>