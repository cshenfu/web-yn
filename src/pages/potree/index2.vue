<template>
  <div class="potree_container" style="position: absolute; width: 100%; height: 100%; left: 0; top: 0">
    <div class="potree-head-wrapper">
      <Head
        title="风电场施工数字孪生平台"
        tag-text="可视化平台"
        mode="custom"
        :menus="potreeMenus"
        :active-key="activePotreeMenu"
        @menu-click="handlePotreeMenuClick"
      />
    </div>

    <!-- 工序选择区域 -->
    <div class="select-btn">
      <el-select
        v-model="selectedRoad"
        placeholder="请选择路段名称"
        :loading="roadLoading"
        clearable
        @change="onRoadChange"
      >
        <el-option
          v-for="item in roadOptions"
          :key="item.value"
          :label="item.label"
          :value="item.value"
        />
      </el-select>

      <el-select
        v-model="selectedProcess"
        placeholder="请选择施工工序"
        :disabled="!selectedRoad"
        clearable
        @change="onProcessChange"
      >
        <el-option
          v-for="item in processOptions"
          :key="item.value"
          :label="item.label"
          :value="item.value"
        />
      </el-select>

      <el-select
        v-model="selectedIndicator"
        placeholder="请选择对比指标"
        :disabled="!selectedProcess"
        clearable
        @change="onIndicatorChange"
      >
        <el-option
          v-for="item in indicatorOptions"
          :key="item.value"
          :label="item.label"
          :value="item.value"
        />
      </el-select>
    </div>

    <EarthworkPanel
      :visible="panelVisible"
      :road-name="selectedRoad"
      :tasks="filteredTasks"
      :indicator-label="selectedIndicatorLabel"
      @close="closePanel"
    />

    <!-- 区域标签 -->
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

    <!-- 地面填充控制面板 -->
    <div v-if="currentPointCloud" class="ground-fill-panel">
      <div class="ground-fill-panel__title">地面填充</div>
      <div class="ground-fill-panel__row">
        <span>显示</span>
        <el-switch v-model="groundFillVisible" @change="toggleGroundFill" />
      </div>
      <div class="ground-fill-panel__row">
        <span>深度 (m)</span>
        <el-slider
          v-model="groundFillDepth"
          :min="10"
          :max="500"
          :step="10"
          style="width: 120px"
          @change="onGroundFillDepthChange"
        />
        <span class="ground-fill-panel__val">{{ groundFillDepth }}</span>
      </div>
      <div class="ground-fill-panel__row">
        <span>透明度</span>
        <el-slider
          v-model="groundFillOpacity"
          :min="10"
          :max="100"
          :step="5"
          style="width: 120px"
          @change="onGroundFillOpacityChange"
        />
        <span class="ground-fill-panel__val">{{ groundFillOpacity }}%</span>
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

// ── Head 菜单 ──────────────────────────────────────────────
const activePotreeMenu = ref('overview')
const potreeMenus = [
  { name: '数据总览', key: 'overview'  },
  { name: '道路工程', key: 'road'      },
  { name: '风机基础', key: 'fanBase'   },
  { name: '吊装平台', key: 'lifting'   },
  { name: '升压站',   key: 'booster'   },
]

const handlePotreeMenuClick = (item) => {
  activePotreeMenu.value = item.key
  const handlers = {
    overview: handleDataOverview,
    road:     handleRoadProject,
    fanBase:  handleFanBase,
    lifting:  handleLiftingPlatform,
    booster:  handleBoosterStation,
  }
  handlers[item.key]?.()
}
const handleDataOverview    = () => console.log('点云：数据总览')
const handleRoadProject     = () => console.log('点云：道路工程')
const handleFanBase         = () => console.log('点云：风机基础')
const handleLiftingPlatform = () => console.log('点云：吊装平台')
const handleBoosterStation  = () => console.log('点云：升压站')

// ── Potree 实例 & 点云状态 ──────────────────────────────────
let viewer            = null
let currentPointCloud = null
let shapeNode         = null
let shpResult         = null
let polygonPoints     = []

// ── 区域点击检测 ────────────────────────────────────────────
let _preparedZones    = null
let _zoneClickHandler = null
let _mouseDownHandler = null

// ── 右侧面板 ────────────────────────────────────────────────
const panelVisible = ref(false)
const panelLoading = ref(false)
const currentZone  = ref(null)

// ── 点云路径 ────────────────────────────────────────────────
const pointCloudPath = ref('http://172.16.13.146:7979/clouds/demo/cloud.js')
const pointCloudName = ref('lion')
const pointCloudShp  = ref('http://172.16.14.94:7979/clouds/testz.shp')
const pointArr  = ref(null)
const tiffArr   = ref(null)
const mockData  = ref([])
let sceneGroundZ = 0

// ── 下拉框 ──────────────────────────────────────────────────
const roadLoading       = ref(false)
const selectedRoad      = ref(null)
const selectedProcess   = ref(null)
const selectedIndicator = ref(null)

// ── 区域标签 ────────────────────────────────────────────────
let _zoneTagCenter = null
let _zoneTagAnimId = null
let _downX = 0, _downY = 0

const zoneTag = ref({
  visible: false,
  x: 0, y: 0,
  type: '', label: '', area: 0,
})

// ── 地面填充状态 ────────────────────────────────────────────
let groundFillMesh       = null
const groundFillVisible  = ref(true)
const groundFillDepth    = ref(50)   // 点云底部以下的深度（米）
const groundFillOpacity  = ref(90)   // 透明度百分比

// ── 计算属性 ────────────────────────────────────────────────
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

const indicatorOptions = [
  { label: '土石方', value: 'earthwork' },
]

const selectedIndicatorLabel = computed(() =>
  indicatorOptions.find(o => o.value === selectedIndicator.value)?.label ?? ''
)

const filteredTasks = computed(() => {
  if (!selectedRoad.value || !selectedProcess.value) return []
  return mockData.value.filter(
    item => item.roadName === selectedRoad.value && item.processCode === selectedProcess.value
  )
})

// ── 下拉框事件 ──────────────────────────────────────────────
const onRoadChange = (val) => {
  selectedProcess.value   = null
  selectedIndicator.value = null
  if (!val) { unloadPointCloud(); return }

  const tasks = mockData.value.filter(item => item.roadName === val)
  if (tasks.length) {
    const singleFileTask = tasks.find(t => t.fileCount === 1)
    if (singleFileTask) {
      try {
        const d = transJsonData(singleFileTask.callbackDataJson)
        if (d?.outputFiles?.[1]) {
          pointCloudPath.value = buildMetadataUrl(d.outputFiles[1], 'pointcloud')
        }
      } catch (e) {
        console.warn('[onRoadChange] 解析 callbackDataJson 失败', e)
      }
    }
  }
}

const onProcessChange = () => {
  selectedIndicator.value = null
}

const onIndicatorChange = async (val) => {
  if (!val) { panelVisible.value = false; return }
  loadPointCloud()
  panelVisible.value = true
  await getDiffData()
  setupZoneClick()
}

// ── 数据获取 ────────────────────────────────────────────────
const getMountedData = async () => {
  roadLoading.value = true
  try {
    const res = await api.getMockData(1)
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
  } catch (err) {
    console.error('[getDiffData]', err)
  }
}

// ── 工具函数 ────────────────────────────────────────────────
const transJsonData = (jsonData) => JSON.parse(jsonData)

const extractGroundZ = (points) => {
  if (!points?.length) return 0
  const first = points[0]
  return Array.isArray(first) ? (first[2] ?? 0) : (first?.z ?? 0)
}

const buildMetadataUrl = (localPath, type) => {
  const baseUrl = 'http://172.16.12.155:9821/huadian'
  const key = 'huadian/'
  const idx = localPath.indexOf(key)
  if (idx === -1) return baseUrl + '/metadata.json'
  const sub = localPath.slice(idx + key.length)
  return type === 'shp' ? `${baseUrl}/${sub}` : `${baseUrl}/${sub}/metadata.json`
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

const project = (v3, cam, w, h) => {
  const p = v3.clone().project(cam)
  return { x: (p.x + 1) * 0.5 * w, y: (1 - p.y) * 0.5 * h, behind: p.z > 1 }
}

const calcCentroid3D = (coords) => {
  let x = 0, y = 0, z = 0
  for (const [cx, cy, cz] of coords) { x += cx; y += cy; z += cz }
  const n = coords.length
  return new THREE.Vector3(x / n, y / n, z / n)
}

// ── 区域标签跟踪 ────────────────────────────────────────────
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
    if (!p.behind) {
      zoneTag.value.x = p.x
      zoneTag.value.y = p.y - 90
    }
    _zoneTagAnimId = requestAnimationFrame(tick)
  }
  _zoneTagAnimId = requestAnimationFrame(tick)
}

const stopZoneTagTracking = () => {
  if (_zoneTagAnimId != null) {
    cancelAnimationFrame(_zoneTagAnimId)
    _zoneTagAnimId = null
  }
}

// ── 面板关闭 ────────────────────────────────────────────────
const closePanel = () => {
  panelVisible.value      = false
  panelLoading.value      = false
  currentZone.value       = null
  selectedIndicator.value = null
  stopZoneTagTracking()
  _zoneTagCenter = null
}

// ── 地面填充 ────────────────────────────────────────────────
const createGroundFill = (pointcloud, depth) => {
  pointcloud.updateMatrixWorld(true)

  // tightBoundingBox 比 boundingBox 更贴合实际点云范围（Potree 会把 boundingBox 扩成正方形）
  const localBox = pointcloud.pcoGeometry?.tightBoundingBox ?? pointcloud.boundingBox
  const worldBox = localBox.clone().applyMatrix4(pointcloud.matrixWorld)

  const bottomZ = worldBox.min.z - depth   // 绝对平底
  const topZ    = worldBox.max.z            // 侧面延伸到点云最高点
  const fillH   = topZ - bottomZ

  if (fillH <= 0) return null

  const hw = (worldBox.max.x - worldBox.min.x) / 2
  const hd = (worldBox.max.y - worldBox.min.y) / 2
  const cx = (worldBox.min.x + worldBox.max.x) / 2
  const cy = (worldBox.min.y + worldBox.max.y) / 2

  // 自定义几何体：无顶面（5面体：底面 + 四个侧面）
  // 顶面不渲染 → 点云上方不会出现填充遮挡
  // 坐标以包围盒 XY 中心为原点，Z 使用绝对值
  const positions = new Float32Array([
    // 底面（法线朝下）
    -hw, -hd, bottomZ,   hw, -hd, bottomZ,   hw,  hd, bottomZ,  -hw,  hd, bottomZ,
    // 前侧面（y = -hd）
    -hw, -hd, bottomZ,   hw, -hd, bottomZ,   hw, -hd, topZ,     -hw, -hd, topZ,
    // 后侧面（y = +hd）
     hw,  hd, bottomZ,  -hw,  hd, bottomZ,  -hw,  hd, topZ,      hw,  hd, topZ,
    // 左侧面（x = -hw）
    -hw,  hd, bottomZ,  -hw, -hd, bottomZ,  -hw, -hd, topZ,     -hw,  hd, topZ,
    // 右侧面（x = +hw）
     hw, -hd, bottomZ,   hw,  hd, bottomZ,   hw,  hd, topZ,      hw, -hd, topZ,
  ])

  const indices = new Uint32Array([
    0,  1,  2,   0,  2,  3,   // 底面
    4,  5,  6,   4,  6,  7,   // 前
    8,  9,  10,  8,  10, 11,  // 后
    12, 13, 14,  12, 14, 15,  // 左
    16, 17, 18,  16, 18, 19,  // 右
  ])

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setIndex(new THREE.BufferAttribute(indices, 1))
  geometry.computeVertexNormals()

  const material = new THREE.MeshBasicMaterial({
    color:      0x8B7355,
    side:       THREE.DoubleSide,   // 双面渲染，从下方也能看到底面
    depthWrite: true,               // 写入深度缓冲，遮挡点云背面
    transparent: groundFillOpacity.value < 100,
    opacity:    groundFillOpacity.value / 100,
  })

  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = 'ground_fill'
  // 顶点坐标已是世界坐标，position 只偏移 XY 中心
  mesh.position.set(cx, cy, 0)
  return mesh
}

const addGroundFill = (depth) => {
  if (!viewer || !currentPointCloud) return
  removeGroundFill()
  if (!groundFillVisible.value) return

  const mesh = createGroundFill(currentPointCloud, depth)
  if (!mesh) return

  groundFillMesh = mesh
  viewer.scene.scene.add(groundFillMesh)
}

const removeGroundFill = () => {
  if (groundFillMesh) {
    viewer.scene.scene.remove(groundFillMesh)
    groundFillMesh.geometry.dispose()
    groundFillMesh.material.dispose()
    groundFillMesh = null
  }
}

const toggleGroundFill = (val) => {
  if (val) {
    addGroundFill(groundFillDepth.value)
  } else {
    removeGroundFill()
  }
}

const onGroundFillDepthChange = () => {
  if (!groundFillVisible.value) return
  addGroundFill(groundFillDepth.value)
}

const onGroundFillOpacityChange = () => {
  if (groundFillMesh) {
    groundFillMesh.material.opacity = groundFillOpacity.value / 100
  }
}

// ── 区域点击检测 ────────────────────────────────────────────
const _mouseDown = (e) => {
  _downX = e.clientX
  _downY = e.clientY
}

const setupZoneClick = () => {
  const zones = tiffArr.value?.cutFillZones
  if (!viewer || !zones?.length || !currentPointCloud) return

  _preparedZones = zones.map(zone => ({
    ...zone,
    rings: zone.geometry.coordinates.map(ring =>
      ring.map(([lon, lat, ele]) => new THREE.Vector3(lon, lat, ele))
    ),
  }))

  const glCanvas = viewer.renderer.domElement
  _mouseDownHandler = _mouseDown
  glCanvas.addEventListener('mousedown', _mouseDownHandler)

  _zoneClickHandler = (e) => {
    const dx = e.clientX - _downX
    const dy = e.clientY - _downY
    if (Math.sqrt(dx * dx + dy * dy) > 5) return
    if (!viewer || !_preparedZones) return

    const cam = viewer.scene.getActiveCamera?.() ?? viewer.scene.camera
    if (!cam) return
    cam.updateMatrixWorld(true)

    const r  = glCanvas.getBoundingClientRect()
    const mx = e.clientX - r.left
    const my = e.clientY - r.top
    const w  = r.width
    const h  = r.height

    let hit = false
    for (const zone of _preparedZones) {
      const outerPts = zone.rings[0].map(v => project(v, cam, w, h))
      if (outerPts.every(p => p.behind)) continue

      if (!hit) {
        removePolygonHighlight({ viewer, name: 'zone_highlight' })
        zoneTag.value.visible = false
        stopZoneTagTracking()
        _zoneTagCenter    = null
        currentZone.value = null
      }

      if (!pip2D(outerPts, mx, my)) continue

      let inHole = false
      for (let i = 1; i < zone.rings.length; i++) {
        const holePts = zone.rings[i].map(v => project(v, cam, w, h))
        if (pip2D(holePts, mx, my)) { inHole = true; break }
      }

      if (!inHole) {
        hit = true
        removePolygonHighlight({ viewer, name: 'zone_highlight' })
        addPolygonHighlight({
          viewer, THREE,
          points:  zone.geometry.coordinates[0],
          color:   0x00ff00,
          opacity: 0,
          borderZ: 2452,
          name:    'zone_highlight',
        })
        currentZone.value = { id: zone.id, type: zone.type, area: zone.area, label: zone.label, color: zone.color }
        const center = calcCentroid3D(zone.geometry.coordinates[0])
        startZoneTagTracking(center)
        zoneTag.value = { ...zoneTag.value, visible: true, area: zone.area, type: zone.type, label: zone.type === 'cut' ? '挖方' : '填方' }
        panelVisible.value = true
        break
      }
    }
  }

  glCanvas.addEventListener('click', _zoneClickHandler)
}

const clearZoneClick = () => {
  if (viewer?.renderer?.domElement) {
    if (_zoneClickHandler) viewer.renderer.domElement.removeEventListener('click', _zoneClickHandler)
    if (_mouseDownHandler) viewer.renderer.domElement.removeEventListener('mousedown', _mouseDownHandler)
  }
  _zoneClickHandler = null
  _mouseDownHandler = null
  _preparedZones    = null
}

// ── 点云加载/卸载 ───────────────────────────────────────────
const loadPointCloud = () => {
  if (!viewer || !pointCloudPath.value) return
  if (currentPointCloud) unloadPointCloud()

  Potree.loadPointCloud('http://172.16.13.146:7979/clouds/newafter/cloud.js', pointCloudName.value, async e => {
    currentPointCloud = e.pointcloud
    viewer.scene.addPointCloud(currentPointCloud)

    const mat = currentPointCloud.material
    mat.size          = 1
    mat.pointSizeType = Potree.PointSizeType.ADAPTIVE

    viewer.fitToScreen()

    // 点云加载完成后添加地面填充
    addGroundFill(groundFillDepth.value)

    if (selectedIndicator.value && tiffArr.value) {
      setupZoneClick()
    }
  })
}

const unloadPointCloud = () => {
  if (!viewer) return
  clearZoneClick()
  removeGroundFill()
  viewer.scene.pointclouds.forEach(p => viewer.scene.scenePointCloud.remove(p))
  viewer.scene.pointclouds = []
  if (shapeNode) viewer.scene.scene.remove(shapeNode)
  currentPointCloud = null
}

// ── 生命周期 ────────────────────────────────────────────────
onMounted(async () => {
  const el = document.getElementById('potree_render_area')
  if (!el) return

  viewer = new Potree.Viewer(el)
  viewer.setEDLEnabled(true)
  viewer.setFOV(60)
  viewer.setPointBudget(5_300_000)
  viewer.loadSettingsFromURL()
  viewer.setBackground('none')
  viewer.scene.scene.background = new THREE.Color(0x69b1f0)

  await getMountedData()
})

onUnmounted(() => {
  clearZoneClick()
  stopZoneTagTracking()
  removeGroundFill()
  if (currentPointCloud) unloadPointCloud()
  viewer = null
})
</script>

<style scoped>
.potree_container {
  width: 100%;
  height: 100%;
}

:deep(#potree_render_area) {
  width: 100%;
  height: 100%;
  background-color: rgba(255, 255, 255, 0.8) !important;
}

.potree-head-wrapper {
  position: absolute;
  left: 0;
  top: 0;
  z-index: 9999;
  width: 100%;
  height: 80px;
}

/* 工序选择 */
.select-btn {
  position: absolute;
  top: 75px;
  z-index: 1000;
  display: flex;
  gap: 12px;
  padding: 10px 16px;
  border-radius: 8px;
}
.select-btn :deep(.el-select)         { width: 180px; }
.select-btn :deep(.el-input__wrapper) { background: rgba(255,255,255,0.08); border-color: rgba(255,255,255,0.2); box-shadow: none; }
.select-btn :deep(.el-input__inner)   { color: #fff; }
.select-btn :deep(.el-input__inner::placeholder) { color: rgba(255,255,255,0.5); }
.select-btn :deep(.el-select__caret) { color: rgba(255,255,255,0.6); }

/* 区域标签 */
.zone-tag {
  position: absolute;
  z-index: 2000;
  display: flex;
  align-items: stretch;
  background: rgba(15, 23, 42, 0.88);
  border-radius: 6px;
  overflow: hidden;
  backdrop-filter: blur(6px);
  box-shadow: 0 4px 16px rgba(0,0,0,0.4);
  pointer-events: none;
  min-width: 120px;
  transform: translateX(-50%);
  white-space: nowrap;
}
.zone-tag__bar     { width: 4px; flex-shrink: 0; }
.zone-tag__content { display: flex; flex-direction: column; gap: 2px; padding: 8px 12px; }
.zone-tag__label   { font-size: 13px; font-weight: 600; color: #f1f5f9; line-height: 1.2; }
.zone-tag__area    { font-size: 12px; color: #94a3b8; line-height: 1.2; }

/* 地面填充控制面板 */
.ground-fill-panel {
  position: absolute;
  right: 16px;
  bottom: 40px;
  z-index: 1000;
  background: rgba(15, 23, 42, 0.88);
  backdrop-filter: blur(6px);
  border-radius: 8px;
  padding: 12px 16px;
  color: #f1f5f9;
  font-size: 13px;
  min-width: 220px;
  box-shadow: 0 4px 16px rgba(0,0,0,0.4);
}
.ground-fill-panel__title {
  font-weight: 600;
  margin-bottom: 10px;
  font-size: 14px;
  color: #e2e8f0;
}
.ground-fill-panel__row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}
.ground-fill-panel__row span:first-child {
  width: 52px;
  flex-shrink: 0;
  color: #94a3b8;
}
.ground-fill-panel__val {
  width: 36px;
  text-align: right;
  color: #94a3b8;
  font-size: 12px;
}
.ground-fill-panel :deep(.el-slider__runway) { background: rgba(255,255,255,0.15); }
.ground-fill-panel :deep(.el-slider__bar)    { background: #3b82f6; }
.ground-fill-panel :deep(.el-slider__button) { border-color: #3b82f6; }
</style>
