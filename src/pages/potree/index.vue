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
  // ✅ 直接使用 npm 安装的 THREE
  import * as THREE from 'three'
  import * as api from '@/api/modules/pointcloud'
  import EarthworkPanel from '@/components/earthwork-panel/index2.vue'
  import Head from '@/layout/components/Head.vue'
  import { addPolygonHighlight, removePolygonHighlight } from '@/utils/potreeHighlight.js'
  
  // head相关
  const activePotreeMenu = ref('overview')
const potreeMenus = [
  {
    name: '数据总览',
    key: 'overview'
  },
  {
    name: '道路工程',
    key: 'road'
  },
  {
    name: '风机基础',
    key: 'fanBase'
  },
  {
    name: '吊装平台',
    key: 'lifting'
  },
  {
    name: '升压站',
    key: 'booster'
  }
]
const handlePotreeMenuClick = (item) => {
  activePotreeMenu.value = item.key
  if (item.key === 'overview') {
    handleDataOverview()
  }
  if (item.key === 'road') {
    handleRoadProject()
  }
  if (item.key === 'fanBase') {
    handleFanBase()
  }
  if (item.key === 'lifting') {
    handleLiftingPlatform()
  }
  if (item.key === 'booster') {
    handleBoosterStation()
  }
}
const handleDataOverview = () => {
  console.log('点云：数据总览')
}
const handleRoadProject = () => {
  console.log('点云：道路工程')
}
const handleFanBase = () => {
  console.log('点云：风机基础')
}
const handleLiftingPlatform = () => {
  console.log('点云：吊装平台')
}
const handleBoosterStation = () => {
  console.log('点云：升压站')
}




  let viewer            = null
  let currentPointCloud = null
  let shapeNode         = null
  let shpResult         = null
  let polygonPoints     = []
  
  // 区域点击检测状态
  let _preparedZones    = null
  let _zoneClickHandler = null
  let _mouseDownHandler = null
  
  // 右侧面板状态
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
  
  // ── 下拉框状态 ─────────────────────────────────────────────────
  const roadLoading      = ref(false)
  const selectedRoad      = ref(null)
  const selectedProcess   = ref(null)
  const selectedIndicator = ref(null)
  
  // 点击填挖方区域
  let _zoneTagCenter  = null
  let _zoneTagAnimId  = null
  const zoneTag = ref({
    visible: false,
    x: 0,
    y: 0,
    type: '',
    label: '',
    area: 0,
  })
  
  // 记录按下时的坐标
  let _downX = 0, _downY = 0
  
  const _mouseDown = (e) => {
    _downX = e.clientX
    _downY = e.clientY
  }
  
  // 计算多边形坐标质心
  const calcCentroid3D = (coords) => {
    let x = 0, y = 0, z = 0
    for (const [cx, cy, cz] of coords) { x += cx; y += cy; z += cz }
    const n = coords.length
    return new THREE.Vector3(x / n, y / n, z / n)
  }
  
  // 启动每帧更新标签屏幕坐标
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
  
  // 停止跟踪
  const stopZoneTagTracking = () => {
    if (_zoneTagAnimId != null) {
      cancelAnimationFrame(_zoneTagAnimId)
      _zoneTagAnimId = null
    }
  }
  
  // 拖动立方体改变视角
  const handleViewChange = ({ yaw, pitch }) => {
    if (!viewer?.scene?.view) return
    viewer.scene.view.yaw   = yaw
    viewer.scene.view.pitch = pitch
  }
  
  // 路段名称选项（从 mockData 中提取唯一 roadName）
  const roadOptions = computed(() => {
    const seen = new Set()
    const result = []
    for (const item of mockData.value) {
      if (!seen.has(item.roadName)) {
        seen.add(item.roadName)
        result.push({ label: item.roadName, value: item.roadName })
      }
    }
    return result
  })
  
  // 施工工序选项（按选中路段过滤，提取唯一 processCode + processName）
  const processOptions = computed(() => {
    if (!selectedRoad.value) return []
    const seen = new Set()
    const result = []
    for (const item of mockData.value) {
      if (item.roadName !== selectedRoad.value) continue
      const key = item.processCode
      if (!seen.has(key)) {
        seen.add(key)
        result.push({ label: item.processName, value: item.processCode })
      }
    }
    return result
  })
  
  // 对比指标选项（固定列表）
  const indicatorOptions = [
    { label: '土石方', value: 'earthwork' },
  ]
  
  // 当前对比指标的显示名称（传给弹窗作标题）
  const selectedIndicatorLabel = computed(() => {
    if (!selectedIndicator.value) return ''
    return indicatorOptions.find(o => o.value === selectedIndicator.value)?.label ?? ''
  })
  
  // 按路段 + 工序过滤的任务列表（传给弹窗用于计算体积）
  const filteredTasks = computed(() => {
    if (!selectedRoad.value || !selectedProcess.value) return []
    return mockData.value.filter(
      item => item.roadName === selectedRoad.value && item.processCode === selectedProcess.value
    )
  })
  
  // ── 下拉框事件处理 ─────────────────────────────────────────────
  const onRoadChange = (val) => {
    selectedProcess.value   = null
    selectedIndicator.value = null
  
    if (!val) {
      unloadPointCloud()
      return
    }
  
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
  
  const onProcessChange = (val) => {
    selectedIndicator.value = null
  }
  
  const onIndicatorChange = async (val) => {
    if (!val) {
      panelVisible.value = false
      return
    }
    loadPointCloud()
    panelVisible.value = true
    await getDiffData()
    setupZoneClick()
  }
  
  // ── 数据获取 ───────────────────────────────────────────────────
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
  
  // ── 工具函数 ───────────────────────────────────────────────────
  const transJsonData = (jsonData) => JSON.parse(jsonData)
  
  const extractGroundZ = (points) => {
    if (!points || points.length === 0) return 0
    const first = points[0]
    if (Array.isArray(first)) return first[2] ?? 0
    return first?.z ?? 0
  }
  
  const buildMetadataUrl = (localPath, type) => {
    const baseUrl = 'http://172.16.12.155:9821/huadian'
    const key = 'huadian/'
    const idx = localPath.indexOf(key)
    if (idx === -1) return baseUrl + '/metadata.json'
    const sub = localPath.slice(idx + key.length)
    return type === 'shp' ? `${baseUrl}/${sub}` : `${baseUrl}/${sub}/metadata.json`
  }
  
  // 2D 射线法点包含测试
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
  
  // 世界坐标 → 屏幕像素坐标
  const project = (v3, cam, w, h) => {
    const p = v3.clone().project(cam)
    return {
      x:      (p.x + 1) * 0.5 * w,
      y:      (1 - p.y) * 0.5 * h,
      behind: p.z > 1,
    }
  }
  
  // ── 接口 ───────────────────────────────────────────────────────
  const getDiffData = async () => {
    try {
      const res = await api.getDiffData({ projectId: 100888, simplifyTolerance: 0.1, outputEPSG: 4543 })
      tiffArr.value = res.data
    } catch (err) {
      console.error('[getDiffData]', err)
    }
  }
  
  // ── 面板 ───────────────────────────────────────────────────────
  const closePanel = () => {
    panelVisible.value      = false
    panelLoading.value      = false
    currentZone.value       = null
    selectedIndicator.value = null
    stopZoneTagTracking()
    _zoneTagCenter = null
  }
  
  // ── 区域点击检测 ───────────────────────────────────────────────
  const setupZoneClick = () => {
    const zones = tiffArr.value?.cutFillZones
    if (!viewer || !zones?.length || !currentPointCloud) return
  
    const off = currentPointCloud.pcoGeometry?.offset ?? { x: 0, y: 0, z: 0 }
    _preparedZones = zones.map(zone => ({
      ...zone,
      rings: zone.geometry.coordinates.map(ring =>
        ring.map(([lon, lat, ele]) => {
          return new THREE.Vector3(lon, lat, ele)
        })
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
  
      const r   = glCanvas.getBoundingClientRect()
      const mx  = e.clientX - r.left
      const my  = e.clientY - r.top
      const w   = r.width
      const h   = r.height
  
      let hit = false
      for (const zone of _preparedZones) {
        const outerPts = zone.rings[0].map(v => project(v, cam, w, h))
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
  
        for (let h2 = 1; h2 < zone.rings.length; h2++) {
          const holePts = zone.rings[h2].map(v => project(v, cam, w, h))
          if (pip2D(holePts, mx, my)) { inHole = true; break }
        }
  
        if (!inHole) {
          hit = true
          removePolygonHighlight({ viewer, name: 'zone_highlight' })
          addPolygonHighlight({
            viewer,
            THREE,
            points: zone.geometry.coordinates[0],
            color: 0x00ff00,
            opacity: 0,
            borderZ: 2452,
            name: 'zone_highlight',
          })
          currentZone.value = { id: zone.id, type: zone.type, area: zone.area, label: zone.label, color: zone.color }
          const center = calcCentroid3D(zone.geometry.coordinates[0])
          startZoneTagTracking(center)
          zoneTag.value.visible = true
          zoneTag.value.area = zone.area
          zoneTag.value.type = zone.type
          zoneTag.value.label = zone.type === "cut" ? "挖方" : "填方"
          panelVisible.value = true
          break
        }
      }
    }
  
    glCanvas.addEventListener('click', _zoneClickHandler)
  }
  
  const clearZoneClick = () => {
    if (viewer?.renderer?.domElement) {
      if (_zoneClickHandler) {
        viewer.renderer.domElement.removeEventListener('click', _zoneClickHandler)
      }
      if (_mouseDownHandler) {
        viewer.renderer.domElement.removeEventListener('mousedown', _mouseDownHandler)
      }
    }
    _zoneClickHandler = null
    _mouseDownHandler = null
    _preparedZones = null
  }
  
  // ── 点云加载/卸载 ──────────────────────────────────────────────
  const loadPointCloud = () => {
    if (!viewer || !pointCloudPath.value) return
    if (currentPointCloud) unloadPointCloud()
  
    Potree.loadPointCloud('http://172.16.13.146:7979/clouds/newafter/cloud.js', pointCloudName.value, async e => {
      currentPointCloud = e.pointcloud
      viewer.scene.addPointCloud(currentPointCloud)
      const mat = currentPointCloud.material
      mat.size = 1
      mat.pointSizeType = Potree.PointSizeType.ADAPTIVE
  
      const loader = new Potree.ShapefileZLoader(THREE)
      // shpResult = await loader.load(pointCloudShp.value)
      // const coord = shpResult.features[0].geometry.coordinates
      // polygonPoints = Array.isArray(coord[0][0]) ? coord[0] : coord
      // pointArr.value = polygonPoints
      // sceneGroundZ = extractGroundZ(polygonPoints)
      viewer.fitToScreen()
  
      if (selectedIndicator.value && tiffArr.value) {
        setupZoneClick()
      }
    })
  }
  
  const unloadPointCloud = () => {
    if (!viewer) return
    clearZoneClick()
    viewer.scene.pointclouds.forEach(p => viewer.scene.scenePointCloud.remove(p))
    viewer.scene.pointclouds = []
    if (shapeNode) viewer.scene.scene.remove(shapeNode)
    currentPointCloud = null
  }
  
  // ── 生命周期 ───────────────────────────────────────────────────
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
    if (currentPointCloud) unloadPointCloud()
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
  .zone-tag__bar {
    width: 4px;
    flex-shrink: 0;
  }
  .zone-tag__content {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 8px 12px;
  }
  .zone-tag__label {
    font-size: 13px;
    font-weight: 600;
    color: #f1f5f9;
    line-height: 1.2;
  }
  .zone-tag__area {
    font-size: 12px;
    color: #94a3b8;
    line-height: 1.2;
  }
  .potree_container {
    width: 100%;
    height: 100%;
  }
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
  .select-btn :deep(.el-select) {
    width: 180px;
  }
  .select-btn :deep(.el-input__wrapper) {
    background: rgba(255, 255, 255, 0.08);
    border-color: rgba(255, 255, 255, 0.2);
    box-shadow: none;
  }
  .select-btn :deep(.el-input__inner) {
    color: #fff;
  }
  .select-btn :deep(.el-input__inner::placeholder) {
    color: rgba(255, 255, 255, 0.5);
  }
  .select-btn :deep(.el-select__caret) {
    color: rgba(255, 255, 255, 0.6);
  }
  .potree-page {
  width: 100%;
  height: 100vh;
  overflow: hidden;
}

.potree-content {
  height: calc(100vh - 80px);
}

.potree-head-wrapper {
  position: absolute;
  left: 0;
  top: 0;
  z-index: 9999;
  width: 100%;
  height: 80px;
}
  </style>