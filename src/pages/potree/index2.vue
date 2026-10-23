<template>
  <div class="potree_container" style="position: absolute; width: 100%; height: 100%; left: 0; top: 0">

    <ModuleFilterBar
      :entity-title="entityTitle"
      :entity-placeholder="entityPlaceholder"
      :entity-value="selectedEntity"
      :entity-options="entityOptions"
      :process-value="selectedProcess"
      :process-options="processOptions"
      :process-disabled="!selectedEntity"
      :indicator-value="selectedIndicator"
      :indicator-options="indicatorOptions"
      :indicator-disabled="!selectedProcess || !indicatorOptions.length"
      :process-view-mode="processViewMode"
      :previous-disabled="previousProcessDisabled"
      @back="backToProject"
      @update:entity-value="onEntityChange"
      @update:process-value="onProcessChange"
      @update:indicator-value="onIndicatorChange"
      @process-view-change="onProcessViewTabChange"
    />

    <button type="button" class="view-3d-btn" @click="resetModuleView">
      <svg class="view-3d-btn__icon" viewBox="0 0 20 20" aria-hidden="true">
        <path
          d="M10 2.2 L17 6 v8 L10 17.8 L3 14 V6 Z"
          fill="none"
          stroke="currentColor"
          stroke-width="1.4"
          stroke-linejoin="round"
        />
        <path
          d="M10 2.2 V10.2 L17 14 M10 10.2 L3 14"
          fill="none"
          stroke="currentColor"
          stroke-width="1.4"
          stroke-linejoin="round"
        />
      </svg>
      <span>3D</span>
    </button>

    <div v-if="cloudLoading" class="custom-loading">
      <span>点云加载中…</span>
    </div>
    <div v-else-if="cloudEmptyHint" class="cloud-empty-hint">
      <span>{{ cloudEmptyHint }}</span>
    </div>

    <!-- 采样点列表面板（宽度 / 厚度 / 纵断高程） -->
    <SurveyPointListPanel
      :visible="surveyPanelVisible"
      :indicator="surveyPanelIndicator"
      :comparison-indicator="surveyPanelComparisonIndicator"
      :features="surveyPanelFeatures"
      @row-click="onSurveyRowClick"
    />

    <!-- 统一采样点弹框（宽度 / 厚度 / 纵断高程 / 路径偏移 / 土石方） -->
    <SurveyMeasurementPopup
      :visible="measurePopup.visible && measurePopup.indicator !== 'rebar'"
      :x="measurePopup.x"
      :y="measurePopup.y"
      :indicator="measurePopup.indicator"
      :stats="measurePopup.stats"
      :feature="measurePopup.feature"
      :placement="measurePopup.placement"
      :sample-name="measurePopup.sampleName"
      @close="closeMeasurePopup"
    />

    <!-- 钢筋捆绑弹窗 -->
    <RebarPanel
      :visible="measurePopup.visible && measurePopup.indicator === 'rebar'"
      :x="measurePopup.x"
      :y="measurePopup.y"
      :comparison-indicator="measurePopup.stats"
      @close="closeMeasurePopup"
    />

    <!-- 指标图例（土石方 / 纵断高程 / 长度 / 路径偏移） -->
    <IndicatorLegend
      :visible="!!indicatorLegend"
      :title="indicatorLegend?.title"
      :items="indicatorLegend?.items ?? []"
    />

    <div id="potree_render_area" :style="{ backgroundImage: `url(${taikongBg})` }"></div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { ElMessage } from 'element-plus'
import * as THREE from 'three'
import * as api from '@/api/modules/pointcloud'
import * as projectApi from '@/api/modules/project'
import ModuleFilterBar from '@/components/module-filter-bar/index.vue'
import SurveyMeasurementPopup from '@/components/survey-measurement-popup/index.vue'
import taikongBg from '@/assets/img/home/taikong.jpeg'
import SurveyPointListPanel from '@/components/survey-point-list-panel/index.vue'
import RebarPanel from '@/components/rebar-panel/index.vue'
import IndicatorLegend from '@/components/indicator-legend/index.vue'
import { buildIndicatorLegend } from '@/utils/indicatorLegendUtils.js'
import {
  waitForPointCloudReady,
  buildWidthMeasures,
  disposeWidthMeasures,
  hitTestWidthMeasures,
} from '@/utils/potreeWidthUtils.js'
import {
  buildThicknessSpheres,
  disposeThicknessSpheres,
  hitTestThicknessSpheres,
} from '@/utils/potreeThicknessUtils.js'
import {
  buildPathOffsetMeshes,
  disposePathOffsetMeshes,
} from '@/utils/potreePathOffsetUtils.js'
import {
  buildEarthworkMeshes,
  disposeEarthworkMeshes,
} from '@/utils/potreeHighlight.js'
import {
  buildFoundationDimensionMeshes,
  disposeFoundationDimensionMeshes,
} from '@/utils/potreeFoundationDimensionUtils.js'
import {
  buildCenterLines,
  disposeCenterLines,
  COMPARE_COLORS as CENTER_LINE_COLORS,
} from '@/utils/potreeCenterLineUtils.js'
import {
  buildLongitudinalElevationLines,
  disposeLongitudinalElevationLines,
  hitTestLongitudinalElevationPoints,
} from '@/utils/potreeLongitudinglElevationUtils.js'
import {
  buildRebarLines,
  disposeRebarLines,
  hitTestRebarLines,
} from '@/utils/potreeRebarUtils.js'
import { applyLeftPanRightRotate } from '@/utils/potreeOrbitMouseUtils.js'
import { fitPointCloudNorth45 } from '@/utils/potreeViewFitUtils.js'
import {
  applyDefaultPathProcess,
  applyDefaultProcessOnPathChange,
  applyDefaultIndicator,
  applyProcessViewTab,
  buildFoundationEntityOptions,
  buildFoundationProcessOptions,
  buildRoadEntityOptions,
  buildRoadProcessOptions,
  getPreviousProcessValue,
  getSelectOptionLabel,
} from '@/utils/potreeDefaultSelection.js'
import {
  getLiftingEntityOptions,
  getLiftingProcessData,
  getLiftingProcessOptions,
} from './liftingMockData.js'
import {
  getBoosterEntityOptions,
  getBoosterProcessData,
  getBoosterProcessOptions,
  isBoosterStationRoad,
} from './boosterMockData.js'

import { useRoute, useRouter } from 'vue-router'

const route  = useRoute()
const router = useRouter()

const CUSTOM_PAGE_TYPES = new Set(['foundation', 'lifting', 'booster'])
const ENTITY_TITLES = {
  road: '路段名称',
  foundation: '风机基础',
  lifting: '吊装平台编号',
  booster: '建筑物名',
}

const currentPageType = computed(() => {
  const q = String(route.query.pageType ?? route.query.type ?? '')
  return CUSTOM_PAGE_TYPES.has(q) ? q : 'road'
})

const entityTitle = computed(() => ENTITY_TITLES[currentPageType.value] ?? '路段名称')
const entityPlaceholder = computed(() => `请选择${entityTitle.value}`)

// ─────────────────────────────────────────────────────────────
// 新 API 格式适配器
// callBackDTOList 是 array of arrays，每个子数组包含同批次数据
// 相同 code 的条目合并 geometry，取第一个非空 comparisonIndicators / volumeSummary
// ─────────────────────────────────────────────────────────────

/**
 * geometry type 映射（用于构建 GeoJSON feature）
 */
const _GEOM_TYPE_MAP = {
  width:                  'LineString',
  thickness:              'Point',
  longitudinal_elevation: 'Point',
  center_offset:          'LineString',
  path_offset:            'Polygon',
}

/**
 * code → 第四个下拉框选项映射（potree 不出现在下拉框中）
 */
const _FD_CODE_TO_OPTION = {
  width:                  { label: '宽度',     value: 'road_width'             },
  thickness:              { label: '厚度',     value: 'road_thickness'         },
  longitudinal_elevation: { label: '纵断高程', value: 'longitudinal_elevation' },
  center_offset:          { label: '长度',     value: 'center_offset'          },
  path_offset:            { label: '路径偏移', value: 'path_offset'            },
  earthwork_volume:       { label: '土石方',   value: 'earthwork'              },
  struct_dim:             { label: '基坑尺寸', value: 'dimension'              },
  rebar:                  { label: '钢筋质量', value: 'rebar'                  },
  building_area:          { label: '建筑面积', value: 'building_area'          },
  retaining_wall:         { label: '挡墙',     value: 'retaining_wall'         },
}

/**
 * 从接口响应中取出 callBackDTOList 或 fd_param 分组。
 *
 * @param {object|null|undefined} responseData - 接口或 mock 原始响应
 * @returns {Array} 分组列表
 */
const _extractCallbackGroups = (responseData) => {
  const candidates = [responseData, responseData?.data, responseData?.data?.data]
  for (const source of candidates) {
    const list = source?.data?.processCurrentData?.callBackDTOList
      ?? source?.processCurrentData?.callBackDTOList
    if (Array.isArray(list)) return list
    const fd = source?.data?.fd_param ?? source?.fd_param
    if (Array.isArray(fd) && fd.length) return [fd]
  }
  return []
}

/**
 * 从分组中解析 potree metadata.json 地址。
 *
 * @param {Array} groups - callBackDTOList 分组
 * @returns {string|null} 点云地址
 */
const _extractPotreeUrl = (groups) => {
  for (const group of groups) {
    if (!Array.isArray(group)) continue
    const potreeEntry = group.find((entry) => entry?.code === 'potree')
    if (!potreeEntry) continue
    const potreeFile = (potreeEntry.output_files ?? []).find(
      (file) => typeof file === 'string' && file.trim(),
    )
    if (!potreeFile) continue
    const base = potreeFile.replace(/\/+$/, '')
    return base.endsWith('/metadata.json') ? base : `${base}/metadata.json`
  }
  return null
}

/**
 * 按 code 聚合非 potree 指标。
 *
 * @param {Array} groups - callBackDTOList 分组
 * @returns {object} code → 指标数据
 */
const _groupIndicatorEntries = (groups) => {
  const dataGroup = groups.find((group) =>
    Array.isArray(group)
    && group.some((entry) => entry?.code && entry.code !== 'potree'),
  ) ?? []
  const grouped = {}
  for (const entry of dataGroup) {
    if (!entry?.code || entry.code === 'potree') continue
    grouped[entry.code] = {
      code: entry.code,
      name: entry.name,
      comparisonIndicators: entry.comparisonIndicators ?? null,
      volumeSummary: entry.volumeSummary ?? null,
      geometry: entry.geometry ?? [],
      output_files: entry.output_files ?? [],
    }
  }
  return grouped
}

/**
 * 解析工序成果：点云地址 + 按 code 聚合的指标。
 *
 * @param {object|null|undefined} responseData - 接口或 mock 响应
 * @returns {{grouped: object, potreeUrl: string|null}} 解析结果
 */
const _parseApiData = (responseData) => {
  const groups = _extractCallbackGroups(responseData)
  return {
    grouped: _groupIndicatorEntries(groups),
    potreeUrl: _extractPotreeUrl(groups),
  }
}

/**
 * grouped → ROAD_DATA
 * 产出结构与组件内各 loadXxx 函数期望的格式保持一致：
 *   { comparisonIndicators: [item], geojson: FeatureCollection }
 */
const _buildRoadData = (grouped) => {
  const result = {}
  for (const [code, entry] of Object.entries(grouped)) {
    if (code === 'potree') continue
    const geomType = _GEOM_TYPE_MAP[code]
    if (!geomType) continue
    result[code] = {
      comparisonIndicators: entry.comparisonIndicators ? [entry.comparisonIndicators] : [],
      geojson: {
        type: 'FeatureCollection',
        features: (entry.geometry ?? []).map(item => {
          let actualType = geomType
          if (code === 'path_offset') {
            // 判断是 Polygon 还是 MultiPolygon
            actualType = typeof item.coordinates?.[0]?.[0]?.[0] === 'number'
              ? 'Polygon'
              : 'MultiPolygon'
          }
          return {
            type:       'Feature',
            geometry:   { type: actualType, coordinates: item.coordinates },
            properties: item.properties,
          }
        }),
      },
    }
  }
  return result
}

/**
 * grouped → 土石方数据
 * 产出结构与 buildEarthworkMeshes / EarthworkPanel 期望格式一致：
 *   { cutFillZones: [{ type, label, color, area, geometry, ...}], volumeSummary, comparisonIndicators }
 */
const _buildEarthworkData = (grouped) => {
  const entry = grouped?.['earthwork_volume']
  if (!entry) return null
  return {
    cutFillZones: (entry.geometry ?? []).map(item => ({
      // properties 包含 type / label / color / area / id
      ...item.properties,
      geometry: { type: 'Polygon', coordinates: item.coordinates },
    })),
    volumeSummary:        entry.volumeSummary,
    comparisonIndicators: entry.comparisonIndicators ? [entry.comparisonIndicators] : [],
  }
}

const POINT_BUDGET = 7_700_000
const FOUNDATION_POINT_CLOUD_URL =
  'https://yn-rustfs.wh-ge.com/yunnan-public/F04011260114/metadata.json'

const LRU_KEEP_PTS = 400_000
const LRU_CLEAN_MS = 8_000

// ── Potree 实例与状态 ─────────────────────────────────────────
let viewer            = null
let currentPointCloud = null
let currentPointCloudUrl = null
let shapeNode         = null

let _visibilityHandler = null
let _lruCleanupTimer   = null

let _earthBgClick     = null
let _earthBgMouseDown = null

// ── 相机视角保存 ──────────────────────────────────────────────
let _savedCameraState = null

// 上一次加载点云对应的道路标识（roadType::roadName）
// 用于切换道路后判断是否需要恢复视角
let _lastCloudRoadKey = null
let _moduleEnterSeq = 0
let _processLoadSeq = 0
let _cloudLoadSeq = 0

const saveCameraState = () => {
  const v = viewer?.scene?.view
  if (!v) return
  _savedCameraState = {
    position: v.position.clone(),
    yaw:      v.yaw,
    pitch:    v.pitch,
    radius:   v.radius,
  }
}

const restoreCameraState = () => {
  const v = viewer?.scene?.view
  if (!v || !_savedCameraState) return
  v.position.copy(_savedCameraState.position)
  v.yaw    = _savedCameraState.yaw
  v.pitch  = _savedCameraState.pitch
  v.radius = _savedCameraState.radius
  _savedCameraState = null
}

/**
 * 当前实体标识，用于判断是否同一实体从而保留相机。
 *
 * @returns {string|null} 模块::实体值
 */
const getCurrentEntityKey = () => {
  if (!selectedEntity.value) return null
  return `${currentPageType.value}::${selectedEntity.value}`
}

const pointCloudName = ref('pointcloud')
let sceneGroundZ = 0

const roadLoading = ref(false)
const foundationLoading = ref(false)
const cloudLoading = ref(false)
const cloudEmptyHint = ref('')
const selectedEntity = ref(null)
const selectedProcess = ref(null)
const selectedIndicator = ref(null)
const processViewMode = ref('current')
const savedCurrentProcess = ref(null)
const foundationDetailData = ref(null)
const roadDetailData = ref(null)
const foundationData = ref(null)

// ── 宽度线段 ──────────────────────────────────────────────────
let widthMeasures        = []
let _widthClickHandler   = null
let _widthDownHandler    = null
let _widthDownX = 0, _widthDownY = 0
let _widthRebuildTimer   = null
let _widthFeatureCenters = []

// ── 厚度球体 ──────────────────────────────────────────────────
let thicknessSpheres         = []
let _thicknessClickHandler   = null
let _thicknessDownHandler    = null
let _thicknessDownX = 0, _thicknessDownY = 0
let _thicknessFeatureCenters = []

// ── 路径偏移面 ────────────────────────────────────────────────
let pathOffsetMeshes = []

// ── 土石方面 ──────────────────────────────────────────────────
let earthworkMeshObjects = []

// ── 土石方气泡窗 ──────────────────────────────────────────────
// ── 道路中心线 ────────────────────────────────────────────────
let _centerLineObjects = []

// ── 纵断高程 ──────────────────────────────────────────────────
let _longitudinalHandle         = null
let _longitudinalClickHandler   = null
let _longitudinalDownHandler    = null
let _longitudinalDownX = 0, _longitudinalDownY = 0
let _longitudinalFeatureCenters = []

// ── 统一弹框 ──────────────────────────────────────────────────
const measurePopup = ref({
  visible: false, x: 0, y: 0,
  indicator: '',
  stats: null,
  feature: null,
  placement: 'anchor',
  sampleName: '',
})

let _measurePopupCenter = null
let _measurePopupAnimId = null

const startMeasurePopupTracking = (worldPos) => {
  _measurePopupCenter = worldPos
  stopMeasurePopupTracking()
  const tick = () => {
    if (!viewer || !measurePopup.value.visible || !_measurePopupCenter) return
    const cam = viewer.scene.getActiveCamera?.() ?? viewer.scene.camera
    if (!cam) return
    cam.updateMatrixWorld(true)
    const gl = viewer.renderer.domElement
    const r  = gl.getBoundingClientRect()
    const p  = project(_measurePopupCenter, cam, r.width, r.height)
    if (!p.behind) {
      measurePopup.value.x = r.left + p.x
      measurePopup.value.y = r.top  + p.y
    }
    _measurePopupAnimId = requestAnimationFrame(tick)
  }
  _measurePopupAnimId = requestAnimationFrame(tick)
}

const stopMeasurePopupTracking = () => {
  if (_measurePopupAnimId != null) {
    cancelAnimationFrame(_measurePopupAnimId)
    _measurePopupAnimId = null
  }
}

const closeMeasurePopup = () => {
  measurePopup.value.visible = false
  stopMeasurePopupTracking()
  _measurePopupCenter = null
}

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

// ─────────────────────────────────────────────────────────────
// GeoJSON feature 3D 中心点
// ─────────────────────────────────────────────────────────────
const computeFeatureCenter = (feature) => {
  const geom   = feature?.geometry
  const coords = geom?.coordinates
  if (!coords) return null

  if (geom.type === 'Point') {
    const [x, y, z] = coords
    return new THREE.Vector3(x, y, z ?? 0)
  }
  if (geom.type === 'LineString') {
    const mid = Math.floor(coords.length / 2)
    return new THREE.Vector3(
      (coords[0][0] + coords[mid][0]) / 2,
      (coords[0][1] + coords[mid][1]) / 2,
      ((coords[0][2] ?? 0) + (coords[mid][2] ?? 0)) / 2,
    )
  }
  if (geom.type === 'MultiPoint') {
    let x = 0, y = 0, z = 0
    for (const [px, py, pz] of coords) { x += px; y += py; z += (pz ?? 0) }
    return new THREE.Vector3(x / coords.length, y / coords.length, z / coords.length)
  }
  if (geom.type === 'Polygon') {
    return calcCentroid3D(coords[0])
  }
  return null
}

const findNearestCenter = (centers, clickX, clickY, cam, rect) => {
  let best = null, bestDist = Infinity
  for (const c of centers) {
    if (!c) continue
    const p = project(c, cam, rect.width, rect.height)
    if (p.behind) continue
    const dx = (rect.left + p.x) - clickX
    const dy = (rect.top  + p.y) - clickY
    const d  = dx * dx + dy * dy
    if (d < bestDist) { bestDist = d; best = c }
  }
  return best
}

// ─────────────────────────────────────────────────────────────
// 当前工序的 grouped 数据（驱动第四个下拉框 & 所有图层加载）
// ─────────────────────────────────────────────────────────────

// 聚合后的接口数据，格式：{ [code]: { comparisonIndicators, volumeSummary, geometry[], output_files[] } }
const currentGroupedData = ref(null)

// 实际用于各图层渲染的 ROAD_DATA（按 code 索引的规范化 GeoJSON 数据）
let ROAD_DATA = {}

let foundationDimensionObjects = []
let foundationRebarObjects = []
let _rebarClickHandler = null
let _rebarDownHandler = null
let _rebarDownX = 0
let _rebarDownY = 0

const entityOptions = computed(() => {
  const page = currentPageType.value
  if (page === 'road') return buildRoadEntityOptions(roadDetailData.value)
  if (page === 'foundation') return buildFoundationEntityOptions(foundationDetailData.value)
  if (page === 'lifting') return getLiftingEntityOptions()
  if (page === 'booster') return getBoosterEntityOptions()
  return []
})

const processOptions = computed(() => {
  if (!selectedEntity.value) return []
  const page = currentPageType.value
  if (page === 'road') {
    return buildRoadProcessOptions(roadDetailData.value, selectedEntity.value)
  }
  if (page === 'foundation') {
    return buildFoundationProcessOptions(foundationDetailData.value, selectedEntity.value)
  }
  if (page === 'lifting') return getLiftingProcessOptions(selectedEntity.value)
  if (page === 'booster') return getBoosterProcessOptions(selectedEntity.value)
  return []
})

// ④ 对比指标选项：从聚合数据的 code 列表动态派生，potree 不出现
const indicatorOptions = computed(() => {
  if (!currentGroupedData.value) return []
  return Object.keys(currentGroupedData.value)
    .filter(code => code !== 'potree' && _FD_CODE_TO_OPTION[code])
    .map(code => _FD_CODE_TO_OPTION[code])
})

/**
 * 返回项目地图，带上当前项目 query。
 *
 * @returns {void}
 */
const backToProject = () => {
  const { projectId, projectName } = route.query
  const query = {}
  if (projectId) query.projectId = projectId
  if (projectName) query.projectName = projectName
  router.push({ path: '/cesium', query })
}

/**
 * 手选或切模块时，把数据条复位为「当前工序」。
 *
 * @returns {void}
 */
const resetProcessViewToCurrent = () => {
  processViewMode.value = 'current'
  savedCurrentProcess.value = null
}

// ── 采样点列表面板（宽度 / 厚度 / 纵断高程）─────────────────
const SURVEY_PANEL_INDICATORS = new Set(['road_width', 'road_thickness', 'longitudinal_elevation'])

const surveyPanelVisible = computed(() =>
  !!selectedIndicator.value && SURVEY_PANEL_INDICATORS.has(selectedIndicator.value)
)

const surveyPanelIndicator = computed(() => selectedIndicator.value ?? '')

const _surveyDataMap = {
  road_width:             () => ROAD_DATA.width,
  road_thickness:         () => ROAD_DATA.thickness,
  longitudinal_elevation: () => ROAD_DATA.longitudinal_elevation,
}

const surveyPanelComparisonIndicator = computed(() => {
  const getter = _surveyDataMap[selectedIndicator.value]
  return getter?.()?.comparisonIndicators?.[0] ?? null
})

const surveyPanelFeatures = computed(() => {
  const getter = _surveyDataMap[selectedIndicator.value]
  return getter?.()?.geojson?.features ?? []
})

// ── 点击采样点列表行 ──────────────────────────────────────────
const onSurveyRowClick = (feature) => {
  if (!feature) { closeMeasurePopup(); return }
  if (!viewer) return

  const geom   = feature.geometry
  const coords = geom?.coordinates
  if (!coords) return

  let cx, cy, cz
  if (geom.type === 'Point') {
    ;[cx, cy, cz] = coords
  } else if (geom.type === 'LineString') {
    const mid = Math.floor(coords.length / 2)
    cx = (coords[0][0] + coords[mid][0]) / 2
    cy = (coords[0][1] + coords[mid][1]) / 2
    cz = ((coords[0][2] ?? 0) + (coords[mid][2] ?? 0)) / 2
  } else {
    return
  }

  const cam = viewer.scene.getActiveCamera?.() ?? viewer.scene.camera
  if (!cam) return
  cam.updateMatrixWorld(true)

  const gl   = viewer.renderer.domElement
  const rect = gl.getBoundingClientRect()
  const v3   = new THREE.Vector3(cx, cy, cz ?? 0)
  const proj = project(v3, cam, rect.width, rect.height)

  if (proj.behind) return

  const ind = selectedIndicator.value
  measurePopup.value = {
    visible:   true,
    x:         rect.left + proj.x,
    y:         rect.top  + proj.y,
    indicator: ind,
    stats:     _surveyDataMap[ind]?.()?.comparisonIndicators?.[0] ?? null,
    feature:   feature,
  }
  startMeasurePopupTracking(v3)
}

const clearFoundationDimensionMeshes = () => {
  disposeFoundationDimensionMeshes(foundationDimensionObjects, viewer)
  foundationDimensionObjects = []
  closeMeasurePopup()
}

const clearFoundationRebarLines = () => {
  const gl = viewer?.renderer?.domElement
  if (gl) {
    if (_rebarClickHandler) gl.removeEventListener('click', _rebarClickHandler)
    if (_rebarDownHandler) gl.removeEventListener('mousedown', _rebarDownHandler)
  }
  _rebarClickHandler = null
  _rebarDownHandler = null
  disposeRebarLines(foundationRebarObjects, viewer)
  foundationRebarObjects = []
  closeMeasurePopup()
}

// ─────────────────────────────────────────────────────────────
// 清理所有叠加层
// ─────────────────────────────────────────────────────────────
const clearAllLayers = () => {
  clearWidthLines()
  clearCenterLines()
  clearThicknessSpheres()
  clearPathOffsetMeshes()
  clearEarthworkMeshes()
  clearLongitudinalElevation()
  clearFoundationDimensionMeshes()
  clearFoundationRebarLines()
  closeMeasurePopup()
  indicatorLegend.value = null
}

// ── 指标图例 ──────────────────────────────────────────────────
const indicatorLegend = ref(null)

/**
 * 取指标图例所需的图层数据。
 *
 * @param {string} indicator - 对比指标值
 * @returns {object|Array|null} 土石方为 cutFillZones，其余为 GeoJSON
 */
const resolveLegendData = (indicator) => {
  if (indicator === 'earthwork') {
    return _buildEarthworkData(currentGroupedData.value)?.cutFillZones ?? null
  }
  return ROAD_DATA[indicator]?.geojson ?? null
}

/**
 * 道路请求参数：从方案 A 选项上取出藏着的 roadType。
 *
 * @returns {{roadType: *, roadSectionName: string|null}} 接口入参
 */
const getRoadRequestParams = () => {
  const opt = entityOptions.value.find(
    (item) => String(item.value) === String(selectedEntity.value),
  )
  return {
    roadType: opt?.roadType ?? null,
    roadSectionName: opt?.roadName ?? null,
  }
}

/**
 * 点云兜底地址。道路不兜底；升压站内道路不兜底。
 *
 * @returns {string|null} metadata.json 地址
 */
const getFallbackPotreeUrl = () => {
  const page = currentPageType.value
  if (page === 'road') return null
  if (page === 'booster' && isBoosterStationRoad(selectedEntity.value)) return null
  return FOUNDATION_POINT_CLOUD_URL
}

/**
 * 无点云时的轻提示文案。
 *
 * @returns {string} 提示
 */
const getEmptyCloudHint = () => {
  if (currentPageType.value === 'booster' && isBoosterStationRoad(selectedEntity.value)) {
    return '暂无站内道路数据'
  }
  return '当前工序暂无点云'
}

/**
 * 请求道路工序成果。
 *
 * @param {string|null} processCode - 工序 code
 * @returns {Promise<object>} 接口响应
 */
const fetchRoadProcessData = (processCode) => {
  const { roadType, roadSectionName } = getRoadRequestParams()
  return api.getRoadData({
    projectId: route.query.projectId,
    roadType,
    roadSectionName,
    processCode,
    previousProcessFlag: true,
  })
}

/**
 * 请求风机基础工序成果。
 *
 * @param {string|null} processCode - 工序 code
 * @returns {Promise<object>} 接口响应
 */
const fetchFoundationProcessData = (processCode) => {
  const rawProjectId = route.query.projectId
  const projectId = Number(rawProjectId)
  const rawCode = Number(processCode)
  return api.getDeviceData({
    projectId: Number.isFinite(projectId) ? projectId : rawProjectId,
    deviceName: selectedEntity.value,
    processCode: Number.isFinite(rawCode) ? rawCode : processCode,
    previousProcessFlag: true,
  })
}

/**
 * 按当前模块取工序成果（接口或 mock）。
 *
 * @param {string|null} processCode - 工序 code
 * @returns {Promise<object|null>} 响应
 */
const fetchModuleProcessData = (processCode) => {
  const page = currentPageType.value
  if (page === 'road') return fetchRoadProcessData(processCode)
  if (page === 'foundation') return fetchFoundationProcessData(processCode)
  if (page === 'lifting') {
    return getLiftingProcessData(selectedEntity.value, processCode)
  }
  if (page === 'booster') {
    return getBoosterProcessData(selectedEntity.value, processCode)
  }
  return null
}

/**
 * 把解析后的工序数据写入图层状态并加载点云。
 *
 * @param {object} grouped - 按 code 聚合的指标
 * @param {string|null} potreeUrl - 点云地址
 * @returns {void}
 */
const applyParsedProcessData = (grouped, potreeUrl) => {
  currentGroupedData.value = grouped
  ROAD_DATA = _buildRoadData(grouped)
  foundationData.value = {
    earthwork: grouped.earthwork_volume ?? null,
    dimension: grouped.struct_dim ?? null,
    rebar: grouped.rebar ?? null,
  }
  const url = potreeUrl || getFallbackPotreeUrl()
  if (url) {
    cloudEmptyHint.value = ''
    loadPointCloud(url, () => { _lastCloudRoadKey = getCurrentEntityKey() })
    return
  }
  unloadPointCloud()
  cloudEmptyHint.value = getEmptyCloudHint()
}

/**
 * 加载当前模块工序数据、点云，并套用第一指标。
 *
 * @param {string|null} processCode - 工序 code
 * @returns {Promise<void>}
 */
const applyModuleProcess = async (processCode) => {
  const seq = ++_processLoadSeq
  selectedIndicator.value = null
  clearAllLayers()
  closeMeasurePopup()
  cloudEmptyHint.value = ''
  if (!processCode || !selectedEntity.value) {
    unloadPointCloud()
    ROAD_DATA = {}
    currentGroupedData.value = null
    return
  }
  const entityKey = getCurrentEntityKey()
  if (!entityKey || entityKey !== _lastCloudRoadKey) {
    _savedCameraState = null
    if (currentPointCloud) unloadPointCloud()
  }
  try {
    const res = await fetchModuleProcessData(processCode)
    if (seq !== _processLoadSeq) return
    const { grouped, potreeUrl } = _parseApiData(res)
    applyParsedProcessData(grouped, potreeUrl)
    applyDefaultIndicator(moduleSelection.value)
  } catch (err) {
    if (seq !== _processLoadSeq) return
    ElMessage.error('获取工序数据失败')
    console.error('[applyModuleProcess]', err)
    ROAD_DATA = {}
    currentGroupedData.value = null
    const fallback = getFallbackPotreeUrl()
    if (fallback) loadPointCloud(fallback, () => { _lastCloudRoadKey = entityKey })
    else cloudEmptyHint.value = getEmptyCloudHint()
  }
}

/**
 * 当前实体展示名，用于白卡「采样」列。
 *
 * @returns {string} 实体 label
 */
const getEntityDisplayName = () => getSelectOptionLabel(entityOptions, selectedEntity.value)

/**
 * 汇总类指标的对比数据。
 *
 * @param {string} indicator - 指标值
 * @returns {object|null} 对比指标
 */
const getSummaryStats = (indicator) => {
  if (indicator === 'earthwork') {
    return currentGroupedData.value?.earthwork_volume?.comparisonIndicators ?? null
  }
  if (indicator === 'center_offset') {
    return ROAD_DATA.center_offset?.geojson?.features?.[0]?.properties
      ?? ROAD_DATA.center_offset?.comparisonIndicators?.[0]
      ?? null
  }
  if (indicator === 'path_offset') {
    return ROAD_DATA.path_offset?.comparisonIndicators?.[0] ?? null
  }
  if (indicator === 'building_area') {
    return currentGroupedData.value?.building_area?.comparisonIndicators ?? null
  }
  if (indicator === 'retaining_wall') {
    return currentGroupedData.value?.retaining_wall?.comparisonIndicators ?? null
  }
  return null
}

/**
 * 打开画布中部白色结果卡。
 *
 * @param {string} indicator - 指标值
 * @returns {void}
 */
const showSummaryCard = (indicator) => {
  const stats = getSummaryStats(indicator)
  if (!stats) return
  measurePopup.value = {
    visible: true,
    x: 0,
    y: 0,
    indicator,
    stats,
    feature: null,
    placement: 'center',
    sampleName: getEntityDisplayName(),
  }
}

/**
 * 铺设指标图层；手选指标只换图层，不卸点云。
 *
 * @param {string|null} val - 指标值
 * @returns {void}
 */
const applyIndicatorLayers = (val) => {
  clearAllLayers()
  closeMeasurePopup()
  if (!val) return
  indicatorLegend.value = buildIndicatorLegend(val, resolveLegendData(val))
  if (val === 'road_width') loadWidthLines(ROAD_DATA.width?.geojson)
  else if (val === 'road_thickness' || val === 'thickness') {
    loadThicknessSpheres(ROAD_DATA.thickness?.geojson)
  } else if (val === 'longitudinal_elevation') {
    const geoData = ROAD_DATA.longitudinal_elevation
    if (geoData?.geojson) loadLongitudinalElevation(geoData.geojson)
  } else if (val === 'center_offset') {
    if (ROAD_DATA.center_offset?.geojson) loadCenterLines(ROAD_DATA.center_offset.geojson)
    showSummaryCard('center_offset')
  } else if (val === 'path_offset') {
    if (ROAD_DATA.path_offset?.geojson) loadPathOffsetMeshes(ROAD_DATA.path_offset.geojson)
    showSummaryCard('path_offset')
  } else if (val === 'earthwork') {
    const earthData = _buildEarthworkData(currentGroupedData.value)
    if (earthData?.cutFillZones?.length) loadEarthworkMeshes(earthData.cutFillZones)
    showSummaryCard('earthwork')
  } else if (val === 'dimension') loadDimensionLayer()
  else if (val === 'rebar') loadRebarLayer()
  else if (val === 'building_area' || val === 'retaining_wall') showSummaryCard(val)
}

/**
 * 风机基坑尺寸线。
 *
 * @returns {void}
 */
const loadDimensionLayer = () => {
  const entry = foundationData.value?.dimension
  if (!entry || !viewer) return
  foundationDimensionObjects = buildFoundationDimensionMeshes(entry.geometry, viewer, {
    onFeatureClick: (_feature, screenX, screenY) => {
      measurePopup.value = {
        visible: true,
        x: screenX,
        y: screenY,
        indicator: 'foundation_dimension',
        stats: null,
        feature: entry,
        placement: 'anchor',
        sampleName: getEntityDisplayName(),
      }
    },
  })
}

/**
 * 钢筋矢量。
 *
 * @returns {void}
 */
const loadRebarLayer = () => {
  const entry = foundationData.value?.rebar
  if (!entry?.geometry?.length) return
  loadFoundationRebarLines(entry)
}

/**
 * 手选实体：改选第一工序 + 第一指标并重新加载点云。
 *
 * @param {string|null} val - 实体值
 * @returns {Promise<void>}
 */
const onEntityChange = async (val) => {
  selectedEntity.value = val
  await applyDefaultProcessOnPathChange(moduleSelection.value, val)
}

/**
 * 手选工序：改选该工序第一指标；同一实体内尽量保留相机。
 *
 * @param {string|null} val - 工序 code
 * @returns {Promise<void>}
 */
const onProcessChange = async (val) => {
  resetProcessViewToCurrent()
  selectedProcess.value = val
  await applyModuleProcess(val)
}

/**
 * 手选指标：只换图层。
 *
 * @param {string|null} val - 指标值
 * @returns {void}
 */
const onIndicatorChange = (val) => {
  selectedIndicator.value = val
  applyIndicatorLayers(val)
}

/**
 * 道路模块按路由 roadName / roadType 预选路段（项目总览道路气泡窗跳转）。
 *
 * @param {Array<{roadName?: string, roadType?: *}>} options - 路段选项
 * @returns {object|null} 命中的路段选项，未指定或找不到时为 null
 */
const findQueryRoadOption = (options) => {
  const { roadName, roadType } = route.query
  if (currentPageType.value !== 'road' || !roadName) return null
  const sameName = options.filter((item) => item.roadName === roadName)
  return sameName.find((item) => String(item.roadType) === String(roadType))
    ?? sameName[0]
    ?? null
}

const moduleSelection = computed(() => ({
  pathRef: selectedEntity,
  findPreferredPath: findQueryRoadOption,
  processRef: selectedProcess,
  indicatorRef: selectedIndicator,
  pathOptions: entityOptions,
  processOptions,
  indicatorOptions,
  applyProcess: applyModuleProcess,
  applyIndicator: applyIndicatorLayers,
  processViewModeRef: processViewMode,
  savedProcessRef: savedCurrentProcess,
  resetCamera: () => { _savedCameraState = null },
  onClearPath: () => {
    unloadPointCloud()
    currentGroupedData.value = null
    ROAD_DATA = {}
    cloudEmptyHint.value = ''
  },
}))

const previousProcessDisabled = computed(() =>
  !getPreviousProcessValue(moduleSelection.value),
)

/**
 * 数据条切换当前 / 上一工序。
 *
 * @param {string} mode - current | previous
 * @returns {Promise<void>}
 */
const onProcessViewTabChange = async (mode) => {
  if (mode === 'analysis') return
  await applyProcessViewTab(moduleSelection.value, mode)
}

/**
 * 3D 按钮：复位当前模块默认视角。
 *
 * @returns {void}
 */
const resetModuleView = () => {
  if (!viewer || !currentPointCloud) return
  if (currentPageType.value === 'road') fitPointCloudNorth45(viewer)
  else viewer.fitToScreen()
}

/**
 * 拉取当前模块实体字典。
 *
 * @returns {Promise<void>}
 */
const loadModuleMeta = async () => {
  if (currentPageType.value === 'road') await getMountedData()
  else if (currentPageType.value === 'foundation') await getFoundationMountedData()
}

/**
 * 进入模块：清场后选第一实体 / 第一工序 / 第一指标并出点云。
 *
 * @returns {Promise<void>}
 */
const enterCurrentModule = async () => {
  const seq = ++_moduleEnterSeq
  resetSceneForNavigation()
  await loadModuleMeta()
  if (seq !== _moduleEnterSeq) return
  await applyDefaultPathProcess(moduleSelection.value)
}

const loadFoundationRebarLines = (entry) => {
  if (!viewer || !entry?.geometry?.length) return

  foundationRebarObjects = buildRebarLines(entry.geometry, viewer, {
    color: '#20E06A',
    opacity: 1,
  })
  if (!foundationRebarObjects.length) return

  const gl = viewer.renderer.domElement
  _rebarDownHandler = (event) => {
    _rebarDownX = event.clientX
    _rebarDownY = event.clientY
  }
  _rebarClickHandler = (event) => {
    const dx = event.clientX - _rebarDownX
    const dy = event.clientY - _rebarDownY
    if (Math.hypot(dx, dy) > 5) return

    const rect = gl.getBoundingClientRect()
    const hit = hitTestRebarLines(
      foundationRebarObjects,
      viewer,
      event.clientX,
      event.clientY,
      rect,
    )

    if (!hit) {
      closeMeasurePopup()
      return
    }

    measurePopup.value = {
      visible: true,
      x: event.clientX,
      y: event.clientY,
      indicator: 'rebar',
      stats: entry.comparisonIndicators ?? null,
      feature: { properties: hit.properties },
    }
    startMeasurePopupTracking(hit.center)
  }

  gl.addEventListener('mousedown', _rebarDownHandler)
  gl.addEventListener('click', _rebarClickHandler)
}

const getMountedData = async () => {
  roadLoading.value = true
  try {
    const res = await projectApi.getRoadDetail(route.query.projectId)
    roadDetailData.value = res?.data ?? null
  } catch (err) {
    console.error('[getMountedData]', err)
    roadDetailData.value = null
  } finally {
    roadLoading.value = false
  }
}

// 获取风机基础数据
const getFoundationMountedData = async () => {
  foundationLoading.value = true

  try {
    const res = await projectApi.getTurbineDetail(route.query.projectId)
    foundationDetailData.value = res?.data ?? null
  } catch (err) {
    console.error('[getFoundationMountedData]', err)
    foundationDetailData.value = null
    ElMessage.error('获取风机基础信息失败')
  } finally {
    foundationLoading.value = false
  }
}

/**
 * 页面类型 / 项目切换时统一清场，避免点云和图层互相残留。
 *
 * @returns {void}
 */
const resetSceneForNavigation = () => {
  _processLoadSeq += 1
  clearAllLayers()
  closeMeasurePopup()
  selectedEntity.value = null
  selectedProcess.value = null
  selectedIndicator.value = null
  foundationData.value = null
  currentGroupedData.value = null
  ROAD_DATA = {}
  resetProcessViewToCurrent()
  cloudLoading.value = false
  cloudEmptyHint.value = ''
  _lastCloudRoadKey = null
  _savedCameraState = null
  if (currentPointCloud) unloadPointCloud()
}

// ─────────────────────────────────────────────────────────────
// 宽度线段：加载与清理
// ─────────────────────────────────────────────────────────────
const loadWidthLines = async (geojson) => {
  if (!viewer || !geojson?.features?.length) return

  await waitForPointCloudReady(5000)
  if (!viewer) return

  widthMeasures = buildWidthMeasures(geojson, viewer, sceneGroundZ, 3, 0.5)
  _widthFeatureCenters = geojson.features.map(f => computeFeatureCenter(f))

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
      measurePopup.value = {
        visible:   true,
        x:         e.clientX,
        y:         e.clientY,
        indicator: 'road_width',
        stats:     ROAD_DATA.width?.comparisonIndicators?.[0] ?? null,
        feature:   { properties: props },
      }
      const nearest = findNearestCenter(_widthFeatureCenters, e.clientX, e.clientY, cam, rect)
      if (nearest) startMeasurePopupTracking(nearest)
    } else {
      closeMeasurePopup()
    }
  }
  gl.addEventListener('click', _widthClickHandler)

  _widthRebuildTimer = setTimeout(async () => {
    _widthRebuildTimer = null
    if (!viewer || !geojson?.features?.length) return
    await waitForPointCloudReady(3000)
    if (!viewer) return
    disposeWidthMeasures(widthMeasures, viewer)
    widthMeasures = buildWidthMeasures(geojson, viewer, sceneGroundZ, 3, 0.5)
  }, 3000)
}

const clearWidthLines = () => {
  if (_widthRebuildTimer !== null) { clearTimeout(_widthRebuildTimer); _widthRebuildTimer = null }
  const gl = viewer?.renderer?.domElement
  if (gl) {
    if (_widthClickHandler) gl.removeEventListener('click',     _widthClickHandler)
    if (_widthDownHandler)  gl.removeEventListener('mousedown', _widthDownHandler)
  }
  _widthClickHandler   = null
  _widthDownHandler    = null
  _widthFeatureCenters = []
  disposeWidthMeasures(widthMeasures, viewer)
  widthMeasures = []
  closeMeasurePopup()
}

// ─────────────────────────────────────────────────────────────
// 厚度球体：加载与清理
// ─────────────────────────────────────────────────────────────
const loadThicknessSpheres = (geojson) => {
  if (!viewer || !geojson?.features?.length) return

  thicknessSpheres = buildThicknessSpheres(geojson, viewer)
  _thicknessFeatureCenters = geojson.features.map(f => computeFeatureCenter(f))

  const gl = viewer.renderer.domElement

  _thicknessDownHandler = (e) => { _thicknessDownX = e.clientX; _thicknessDownY = e.clientY }
  gl.addEventListener('mousedown', _thicknessDownHandler)

  _thicknessClickHandler = (e) => {
    const dx = e.clientX - _thicknessDownX
    const dy = e.clientY - _thicknessDownY
    if (Math.sqrt(dx * dx + dy * dy) > 5) return

    const cam = viewer.scene.getActiveCamera?.() ?? viewer.scene.camera
    if (!cam) return
    cam.updateMatrixWorld(true)

    const rect  = gl.getBoundingClientRect()
    const props = hitTestThicknessSpheres(
      thicknessSpheres,
      e.clientX - rect.left,
      e.clientY - rect.top,
      cam, rect,
    )

    if (props) {
      measurePopup.value = {
        visible:   true,
        x:         e.clientX,
        y:         e.clientY,
        indicator: 'road_thickness',
        stats:     ROAD_DATA.thickness?.comparisonIndicators?.[0] ?? null,
        feature:   { properties: props },
      }
      const nearest = findNearestCenter(_thicknessFeatureCenters, e.clientX, e.clientY, cam, rect)
      if (nearest) startMeasurePopupTracking(nearest)
    } else {
      closeMeasurePopup()
    }
  }
  gl.addEventListener('click', _thicknessClickHandler)
}

const clearThicknessSpheres = () => {
  const gl = viewer?.renderer?.domElement
  if (gl) {
    if (_thicknessClickHandler) gl.removeEventListener('click',     _thicknessClickHandler)
    if (_thicknessDownHandler)  gl.removeEventListener('mousedown', _thicknessDownHandler)
  }
  _thicknessClickHandler   = null
  _thicknessDownHandler    = null
  _thicknessFeatureCenters = []
  disposeThicknessSpheres(thicknessSpheres, viewer)
  thicknessSpheres = []
  closeMeasurePopup()
}

// ─────────────────────────────────────────────────────────────
// 路径偏移面：加载与清理
// ─────────────────────────────────────────────────────────────
const loadPathOffsetMeshes = (geojson) => {
  if (!viewer || !geojson?.features?.length) return
  pathOffsetMeshes = buildPathOffsetMeshes(geojson, viewer, {
    onFeatureClick: (feature, screenX, screenY) => {
      measurePopup.value = {
        visible:   true,
        x:         screenX,
        y:         screenY,
        indicator: 'path_offset',
        stats:     ROAD_DATA.path_offset?.comparisonIndicators?.[0] ?? null,
        feature,
      }
    },
  })
}

const clearPathOffsetMeshes = () => {
  disposePathOffsetMeshes(pathOffsetMeshes, viewer)
  pathOffsetMeshes = []
  closeMeasurePopup()
}

// ─────────────────────────────────────────────────────────────
// 土石方面（Overlay Canvas）：加载与清理
// ─────────────────────────────────────────────────────────────
const loadEarthworkMeshes = (cutFillZones) => {
  if (!viewer || !cutFillZones?.length) return
  const gl = viewer.renderer.domElement
  let downX = 0
  let downY = 0
  _earthBgMouseDown = (e) => { downX = e.clientX; downY = e.clientY }
  _earthBgClick = (e) => {
    if (Math.sqrt((e.clientX - downX) ** 2 + (e.clientY - downY) ** 2) > 5) return
    closeMeasurePopup()
  }
  gl.addEventListener('mousedown', _earthBgMouseDown)
  gl.addEventListener('click', _earthBgClick)
  earthworkMeshObjects = buildEarthworkMeshes(cutFillZones, viewer, {
    onZoneClick: () => showSummaryCard('earthwork'),
  })
}

const clearEarthworkMeshes = () => {
  const gl = viewer?.renderer?.domElement
  if (gl) {
    if (_earthBgClick) gl.removeEventListener('click', _earthBgClick)
    if (_earthBgMouseDown) gl.removeEventListener('mousedown', _earthBgMouseDown)
  }
  _earthBgClick = null
  _earthBgMouseDown = null
  disposeEarthworkMeshes(earthworkMeshObjects, viewer)
  earthworkMeshObjects = []
}

// ─────────────────────────────────────────────────────────────
// 道路中心线：加载与清理
// ─────────────────────────────────────────────────────────────
const loadCenterLines = (geojson) => {
  if (!viewer || !geojson?.features?.length) return
  _centerLineObjects = buildCenterLines(geojson, viewer, CENTER_LINE_COLORS)
}

const clearCenterLines = () => {
  disposeCenterLines(_centerLineObjects, viewer)
  _centerLineObjects = []
}

// ─────────────────────────────────────────────────────────────
// 纵断高程：加载与清理
// ─────────────────────────────────────────────────────────────
const loadLongitudinalElevation = (geojson) => {
  if (!viewer || !geojson?.features?.length) return

  _longitudinalHandle = buildLongitudinalElevationLines(viewer, geojson.features)
  _longitudinalFeatureCenters = geojson.features.map(f => computeFeatureCenter(f))

  const gl = viewer.renderer.domElement

  _longitudinalDownHandler = (e) => { _longitudinalDownX = e.clientX; _longitudinalDownY = e.clientY }
  gl.addEventListener('mousedown', _longitudinalDownHandler)

  _longitudinalClickHandler = (e) => {
    const dx = e.clientX - _longitudinalDownX
    const dy = e.clientY - _longitudinalDownY
    if (Math.sqrt(dx * dx + dy * dy) > 5) return

    const cam = viewer.scene.getActiveCamera?.() ?? viewer.scene.camera
    if (!cam) return
    cam.updateMatrixWorld(true)

    const rect  = gl.getBoundingClientRect()
    const props = hitTestLongitudinalElevationPoints(
      viewer, _longitudinalHandle, e, _longitudinalDownX, _longitudinalDownY,
    )

    if (props) {
      measurePopup.value = {
        visible:   true,
        x:         e.clientX,
        y:         e.clientY,
        indicator: 'longitudinal_elevation',
        stats:     ROAD_DATA.longitudinal_elevation?.comparisonIndicators?.[0] ?? null,
        feature:   { properties: props },
      }
      const nearest = findNearestCenter(_longitudinalFeatureCenters, e.clientX, e.clientY, cam, rect)
      if (nearest) startMeasurePopupTracking(nearest)
    } else {
      closeMeasurePopup()
    }
  }
  gl.addEventListener('click', _longitudinalClickHandler)
}

const clearLongitudinalElevation = () => {
  const gl = viewer?.renderer?.domElement
  if (gl) {
    if (_longitudinalClickHandler) gl.removeEventListener('click',     _longitudinalClickHandler)
    if (_longitudinalDownHandler)  gl.removeEventListener('mousedown', _longitudinalDownHandler)
  }
  _longitudinalClickHandler   = null
  _longitudinalDownHandler    = null
  _longitudinalFeatureCenters = []
  disposeLongitudinalElevationLines(viewer, _longitudinalHandle)
  _longitudinalHandle = null
  closeMeasurePopup()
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
// 点云加载 / 卸载（道路模式，单点云）
// ─────────────────────────────────────────────────────────────
/**
 * 探测 metadata.json 是否可解析，避免 404/HTML 让加载圈一直转。
 *
 * @param {string} url - metadata.json 地址
 * @returns {Promise<boolean>} 可加载时为 true
 */
const probePotreeUrl = async (url) => {
  try {
    const res = await fetch(url)
    if (!res.ok) return false
    const data = await res.json()
    return !!data
  } catch {
    return false
  }
}

/**
 * 把已加载的点云挂到场景并拟合视角。
 *
 * @param {object} event - Potree.loadPointCloud 回调事件
 * @param {string} url - metadata.json 地址
 * @param {number} seq - 本次加载序号
 * @param {() => void} [onReady] - 加载完成回调
 * @returns {void}
 */
const onPointCloudLoaded = (event, url, seq, onReady) => {
  if (seq !== _cloudLoadSeq) {
    event.pointcloud?.material?.dispose?.()
    return
  }
  currentPointCloud = event.pointcloud
  currentPointCloudUrl = url
  viewer.scene.addPointCloud(currentPointCloud)
  const mat = currentPointCloud.material
  mat.size = 1
  mat.pointSizeType = Potree.PointSizeType.ADAPTIVE
  if (_savedCameraState) restoreCameraState()
  else if (currentPageType.value === 'road') {
    requestAnimationFrame(() => { if (viewer) fitPointCloudNorth45(viewer) })
  } else {
    viewer.fitToScreen()
  }
  startLruCleanup()
  const worldBb = currentPointCloud.boundingBox
    ?.clone()
    .applyMatrix4(currentPointCloud.matrixWorld)
  if (worldBb) sceneGroundZ = worldBb.min.z
  cloudLoading.value = false
  onReady?.()
}

/**
 * 加载点云；过期回调直接丢弃，避免切模块后旧点云回写。
 *
 * @param {string} url - metadata.json 地址
 * @param {() => void} [onReady] - 加载完成回调
 * @returns {void}
 */
const loadPointCloud = (url, onReady) => {
  if (!viewer || !url) return
  if (currentPointCloud) {
    saveCameraState()
    unloadPointCloud()
  }
  const seq = ++_cloudLoadSeq
  cloudLoading.value = true
  probePotreeUrl(url).then((ok) => {
    if (seq !== _cloudLoadSeq) return
    if (!ok) {
      cloudLoading.value = false
      cloudEmptyHint.value = getEmptyCloudHint()
      return
    }
    Potree.loadPointCloud(url, pointCloudName.value, (event) => {
      onPointCloudLoaded(event, url, seq, onReady)
    })
  })
}

/**
 * 卸载当前点云并作废进行中的加载。
 *
 * @returns {void}
 */
const unloadPointCloud = () => {
  _cloudLoadSeq += 1
  if (!viewer) return
  cloudLoading.value = false
  clearAllLayers()
  stopLruCleanup()

  viewer.scene.pointclouds.forEach(pc => {
    if (pc.material) pc.material.dispose()
    viewer.scene.scenePointCloud.remove(pc)
  })
  viewer.scene.pointclouds = []

  flushBinCache()

  if (shapeNode) { viewer.scene.scene.remove(shapeNode); shapeNode = null }
  currentPointCloud = null
  currentPointCloudUrl = null
}

onMounted(async () => {
  const el = document.getElementById('potree_render_area')
  if (!el) return

  viewer = new Potree.Viewer(el)
  viewer.setEDLEnabled(true)
  viewer.setFOV(60)
  viewer.setPointBudget(POINT_BUDGET)
  viewer.loadSettingsFromURL()
  viewer.setBackground('none')
  viewer.scene.scene.background = null
  applyLeftPanRightRotate(viewer)

  if (typeof Potree !== 'undefined' && Potree.Global) {
    Potree.Global.maxNodesLoading = 4
  }

  _visibilityHandler = () => {
    if (!viewer) return
    document.hidden ? viewer.pause?.() : viewer.resume?.()
  }
  document.addEventListener('visibilitychange', _visibilityHandler)
  await enterCurrentModule()
})

watch(
  () => [route.fullPath, currentPageType.value],
  async () => {
    if (!viewer) return
    await enterCurrentModule()
  },
  { flush: 'post' },
)

onUnmounted(() => {
  clearAllLayers()
  stopMeasurePopupTracking()
  stopLruCleanup()
  unloadPointCloud()
  if (_visibilityHandler) {
    document.removeEventListener('visibilitychange', _visibilityHandler)
    _visibilityHandler = null
  }
  viewer?.renderer?.dispose?.()
  viewer = null
})
</script>

<style scoped>
.potree_container { width: 100%; height: 100%; }
:deep(#potree_render_area) {
  width: 100%;
  height: 100%;
  background-color: transparent !important;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
}

.view-3d-btn {
  position: absolute;
  top: calc(var(--vis-header-height, 56px) + 23px);
  right: 16px;
  z-index: 2500;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 40px;
  padding: 0 12px;
  border: 1px solid #E6E8EE;
  border-radius: 6px;
  background: #fff;
  color: #1D1D1D;
  font-size: 13px;
  cursor: pointer;
}
.view-3d-btn:hover { color: #0052D9; }
.view-3d-btn__icon {
  width: 16px;
  height: 16px;
  display: block;
}

.custom-loading,
.cloud-empty-hint {
  position: absolute;
  top: calc(var(--vis-header-height, 56px) + 71px);
  left: 50%;
  transform: translateX(-50%);
  z-index: 1000;
  padding: 6px 18px;
  background: rgba(15, 23, 42, 0.75);
  border-radius: 20px;
  color: #e2e8f0;
  font-size: 13px;
  backdrop-filter: blur(4px);
  pointer-events: none;
}
</style>