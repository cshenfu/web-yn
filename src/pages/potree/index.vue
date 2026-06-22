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
        <el-select
          v-model="selectedRoad"
          placeholder="请选择路段名称"
          :loading="roadLoading"
          clearable
          @change="onRoadChange"
          class="select-control"
        >
          <el-option
            v-for="item in roadOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </div>

      <div class="select-item">
        <img class="select-icon" src="@/assets/img/icon/gongxu-icon.png" alt="工序">
        <span class="select-label">施工工序</span>
        <el-select
          v-model="selectedProcess"
          placeholder="请选择施工工序"
          :disabled="!selectedRoad"
          clearable
          @change="onProcessChange"
          class="select-control"
        >
          <el-option
            v-for="item in processOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </div>

      <div class="select-item">
        <img class="select-icon" src="@/assets/img/icon/duibi-icon.png" alt="指标">
        <span class="select-label">对比指标</span>
        <el-select
          v-model="selectedIndicator"
          placeholder="请选择对比指标"
          :disabled="!selectedProcess"
          clearable
          @change="onIndicatorChange"
          class="select-control"
        >
          <el-option
            v-for="item in indicatorOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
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

    <div
      v-if="zoneTag.visible"
      class="zone-tag"
      :style="{ left: zoneTag.x + 'px', top: zoneTag.y + 'px' }"
    >
      <span
        class="zone-tag__bar"
        :style="{ background: zoneTag.type === 'fill' ? '#3B82F6' : '#EF4444' }"
      ></span>
      <div class="zone-tag__content">
        <span class="zone-tag__label">{{ zoneTag.label }}</span>
        <span class="zone-tag__area">{{ zoneTag.area }} m²</span>
      </div>
    </div>

    <div id="potree_render_area"></div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import * as THREE from 'three'
import * as api from '@/api/modules/pointcloud'
import EarthworkPanel from '@/components/earthwork-panel/index2.vue'
import Head from '@/layout/components/Head.vue'
import { addPolygonHighlight, removePolygonHighlight } from '@/utils/potreeHighlight.js'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

// ─────────────────────────────────────────────────────────────
// 常量：点预算（最大加载点数）与 LRU 保留阈值
// ─────────────────────────────────────────────────────────────
const POINT_BUDGET   = 500_000   // 50 万：控制最大渲染点数，预算满后停止请求 bin
const LRU_KEEP_PTS   = 400_000   // 保留最近使用的 40 万点，超出部分定期 dispose
const LRU_CLEAN_MS   = 8_000     // 每 8 秒执行一次 LRU 尾部驱逐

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
let viewer             = null
let currentPointCloud  = null
let shapeNode          = null
let polygonPoints      = []

let _preparedZones     = null
let _zoneClickHandler  = null
let _mouseDownHandler  = null
let _visibilityHandler = null
let _lruCleanupTimer   = null   // 定时 LRU 清理句柄

// ── 面板 ──────────────────────────────────────────────────────
const panelVisible  = ref(false)
const panelLoading  = ref(false)
const currentZone   = ref(null)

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

// ── 区域标签 ──────────────────────────────────────────────────
let _zoneTagCenter = null
let _zoneTagAnimId = null
let _downX = 0, _downY = 0

const zoneTag = ref({ visible: false, x: 0, y: 0, type: '', label: '', area: 0 })

const _mouseDown = (e) => { _downX = e.clientX; _downY = e.clientY }

// ── 工具函数 ──────────────────────────────────────────────────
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

const transJsonData   = (json) => JSON.parse(json)
const extractGroundZ  = (pts) => {
  if (!pts?.length) return 0
  const f = pts[0]
  return Array.isArray(f) ? (f[2] ?? 0) : (f?.z ?? 0)
}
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

// ── 计算属性 ──────────────────────────────────────────────────
const roadOptions = computed(() => {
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
  if (!selectedRoad.value) return []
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

const indicatorOptions = [{ label: '土石方', value: 'earthwork' }]

const selectedIndicatorLabel = computed(() =>
  indicatorOptions.find(o => o.value === selectedIndicator.value)?.label ?? ''
)

const filteredTasks = computed(() => {
  if (!selectedRoad.value || !selectedProcess.value) return []
  return mockData.value.filter(
    item => item.roadName === selectedRoad.value && item.processCode === selectedProcess.value
  )
})

// ── 下拉框事件 ────────────────────────────────────────────────
const onRoadChange = (val) => {
  selectedProcess.value   = null
  selectedIndicator.value = null
  if (!val) { unloadPointCloud(); return }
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

const onProcessChange = () => { selectedIndicator.value = null }

const onIndicatorChange = async (val) => {
  if (!val) { panelVisible.value = false; return }
  loadPointCloud()
  panelVisible.value = true
  await getDiffData()
  setupZoneClick()
}

// ── 数据获取 ──────────────────────────────────────────────────
const getMountedData = async () => {
  roadLoading.value = true
  const param = {
    projectId:route.query.projectId
  }
  try {
    const res = await api.getMockData(param)
    mockData.value = res ?? []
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

// ── 面板 ──────────────────────────────────────────────────────
const closePanel = () => {
  panelVisible.value = false; panelLoading.value = false
  currentZone.value = null; selectedIndicator.value = null
  stopZoneTagTracking(); _zoneTagCenter = null
}

// ── 区域点击 ──────────────────────────────────────────────────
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
    const r = gl.getBoundingClientRect()
    const mx = e.clientX - r.left, my = e.clientY - r.top
    let hit = false
    for (const zone of _preparedZones) {
      const outerPts = zone.rings[0].map(v => project(v, cam, r.width, r.height))
      if (outerPts.every(p => p.behind)) continue
      if (!hit) {
        removePolygonHighlight({ viewer, name: 'zone_highlight' })
        zoneTag.value.visible = false; stopZoneTagTracking()
        _zoneTagCenter = null; currentZone.value = null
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

const clearZoneClick = () => {
  if (viewer?.renderer?.domElement) {
    if (_zoneClickHandler) viewer.renderer.domElement.removeEventListener('click', _zoneClickHandler)
    if (_mouseDownHandler) viewer.renderer.domElement.removeEventListener('mousedown', _mouseDownHandler)
  }
  _zoneClickHandler = null; _mouseDownHandler = null; _preparedZones = null
}

// ─────────────────────────────────────────────────────────────
// LRU 内存管理
// ─────────────────────────────────────────────────────────────

/**
 * 驱逐 LRU 尾部（最久未访问）的节点，直到缓存点数 ≤ keepPoints
 * 保留头部（当前视野内最近访问的节点），不会引起画面闪烁
 */
const evictOldBinNodes = (keepPoints = LRU_KEEP_PTS) => {
  if (typeof Potree === 'undefined' || !Potree.lru) return

  let node = Potree.lru.last
  let freed = 0

  while (node && Potree.lru.numPoints > keepPoints) {
    const prev = node.prev
    const geom = node.geometryNode

    if (geom) {
      const pts = geom.numPoints ?? 0
      if (geom.geometry) { geom.geometry.dispose(); geom.geometry = null }
      geom.loaded = false
      freed += pts
      Potree.lru.numPoints = Math.max(0, Potree.lru.numPoints - pts)
      // 修复链表
      if (node.prev) node.prev.next = node.next
      if (node.next) node.next.prev = node.prev
      if (Potree.lru.first === node) Potree.lru.first = node.next
      if (Potree.lru.last  === node) Potree.lru.last  = node.prev
      if (geom.id && Potree.lru.items) delete Potree.lru.items[geom.id]
    }

    node = prev
  }

  if (freed > 0) {
    console.log(`[Potree LRU] 驱逐 ${freed.toLocaleString()} 点，当前缓存 ${Potree.lru.numPoints.toLocaleString()} 点`)
  }
}

/**
 * 全量清理：dispose 所有 LRU 节点并重置缓存结构
 * 用于卸载点云时
 */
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

  // pointBudget 短暂置 0 触发 Potree 内部驱逐逻辑
  if (viewer) {
    viewer.setPointBudget(0)
    requestAnimationFrame(() => viewer?.setPointBudget(POINT_BUDGET))
  }
}

/** 启动定时尾部驱逐（点云加载后调用） */
const startLruCleanup = () => {
  stopLruCleanup()
  _lruCleanupTimer = setInterval(() => evictOldBinNodes(LRU_KEEP_PTS), LRU_CLEAN_MS)
}

/** 停止定时驱逐 */
const stopLruCleanup = () => {
  if (_lruCleanupTimer) { clearInterval(_lruCleanupTimer); _lruCleanupTimer = null }
}

// ─────────────────────────────────────────────────────────────
// 点云加载 / 卸载
// ─────────────────────────────────────────────────────────────
const loadPointCloud = () => {
  if (!viewer || !pointCloudPath.value) return
  if (currentPointCloud) unloadPointCloud()

  Potree.loadPointCloud('https://twin.wh-ge.com/clouds/newafter/cloud.js', pointCloudName.value, async e => {
    currentPointCloud = e.pointcloud
    viewer.scene.addPointCloud(currentPointCloud)
    const mat = currentPointCloud.material
    mat.size = 1
    mat.pointSizeType = Potree.PointSizeType.ADAPTIVE

    viewer.fitToScreen()

    // ✅ 点云就绪后启动定时 LRU 尾部驱逐
    startLruCleanup()

    if (selectedIndicator.value && tiffArr.value) setupZoneClick()
  })
}

const unloadPointCloud = () => {
  if (!viewer) return
  clearZoneClick()
  stopLruCleanup()   // ✅ 先停定时器

  viewer.scene.pointclouds.forEach(pc => {
    if (pc.material) pc.material.dispose()
    viewer.scene.scenePointCloud.remove(pc)
  })
  viewer.scene.pointclouds = []

  flushBinCache()   // ✅ 全量清理 LRU + GPU 资源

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
  viewer.setPointBudget(POINT_BUDGET)   // ✅ 50 万点上限
  viewer.loadSettingsFromURL()
  viewer.setBackground('none')
  viewer.scene.scene.background = new THREE.Color(0x69b1f0)

  // ✅ 限制并发 bin 请求数
  if (typeof Potree !== 'undefined' && Potree.Global) {
    Potree.Global.maxNodesLoading = 4
  }

  // ✅ 页面切换到后台时暂停渲染循环
  _visibilityHandler = () => {
    if (!viewer) return
    document.hidden ? viewer.pause?.() : viewer.resume?.()
  }
  document.addEventListener('visibilitychange', _visibilityHandler)

  await getMountedData()
})

onUnmounted(() => {
  clearZoneClick()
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
.zone-tag__bar   { width: 4px; flex-shrink: 0; }
.zone-tag__content {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 12px;
}
.zone-tag__label { font-size: 13px; font-weight: 600; color: #f1f5f9; line-height: 1.2; }
.zone-tag__area  { font-size: 12px; color: #94a3b8; line-height: 1.2; }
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
.select-btn :deep(.el-select)        { width: 100%; }
.select-btn :deep(.el-input__wrapper){ background: transparent; border: none; box-shadow: none; }
.select-btn :deep(.el-input__inner)  { color: #333; }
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
</style>