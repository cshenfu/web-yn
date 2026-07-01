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

      <!-- 视图模式按钮栏（始终显示） -->
      <!-- <div class="view-mode-bar">
        <button
          class="view-btn"
          :class="{ 'view-btn--active': activeViewMode === 'data' }"
          @click="onViewModeClick('data')"
        >数据</button>

        <button
          class="view-btn"
          :class="{ 'view-btn--active': activeViewMode === 'current' }"
          @click="onViewModeClick('current')"
        >
          <span class="view-btn__eye" @click.stop="toggleEyeVisible('current')" title="显示/隐藏">
            <svg v-if="eyeVisible.current" viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
              <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zm0 12.5a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/>
            </svg>
            <svg v-else viewBox="0 0 24 24" width="14" height="14" fill="currentColor" opacity="0.4">
              <path d="M12 7a5 5 0 0 1 5 5c0 .64-.13 1.26-.36 1.82l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.74-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.36 7 12 7zM2 4.27l2.28 2.28.46.46A11.8 11.8 0 0 0 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65a3 3 0 0 0 3 3c.22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53a5 5 0 0 1-5-5c0-.79.2-1.53.53-2.2zm4.31-.78 3.15 3.15.02-.16a3 3 0 0 0-3-3l-.17.01z"/>
            </svg>
          </span>
          当前工序
        </button>

        <button
          class="view-btn"
          :class="{ 'view-btn--active': activeViewMode === 'previous' }"
          @click="onViewModeClick('previous')"
        >
          <span class="view-btn__eye" @click.stop="toggleEyeVisible('previous')" title="显示/隐藏">
            <svg v-if="eyeVisible.previous" viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
              <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zm0 12.5a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/>
            </svg>
            <svg v-else viewBox="0 0 24 24" width="14" height="14" fill="currentColor" opacity="0.4">
              <path d="M12 7a5 5 0 0 1 5 5c0 .64-.13 1.26-.36 1.82l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.74-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.36 7 12 7zM2 4.27l2.28 2.28.46.46A11.8 11.8 0 0 0 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65a3 3 0 0 0 3 3c.22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53a5 5 0 0 1-5-5c0-.79.2-1.53.53-2.2zm4.31-.78 3.15 3.15.02-.16a3 3 0 0 0-3-3l-.17.01z"/>
            </svg>
          </span>
          上一工序
        </button>

        <button
          class="view-btn"
          :class="{ 'view-btn--active': activeViewMode === 'analysis' }"
          @click="onViewModeClick('analysis')"
        >
          <span class="view-btn__eye" @click.stop="toggleEyeVisible('analysis')" title="显示/隐藏">
            <svg v-if="eyeVisible.analysis" viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
              <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zm0 12.5a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/>
            </svg>
            <svg v-else viewBox="0 0 24 24" width="14" height="14" fill="currentColor" opacity="0.4">
              <path d="M12 7a5 5 0 0 1 5 5c0 .64-.13 1.26-.36 1.82l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.74-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.36 7 12 7zM2 4.27l2.28 2.28.46.46A11.8 11.8 0 0 0 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65a3 3 0 0 0 3 3c.22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53a5 5 0 0 1-5-5c0-.79.2-1.53.53-2.2zm4.31-.78 3.15 3.15.02-.16a3 3 0 0 0-3-3l-.17.01z"/>
            </svg>
          </span>
          指标分析
        </button>
      </div> -->
    </div>

    <EarthworkPanel
      :visible="panelVisible"
      :road-name="selectedRoad"
      :tasks="filteredTasks"
      :indicator-label="selectedIndicatorLabel"
      :comparison-indicator="tiffArr?.comparisonIndicators?.[0] ?? null"
      @close="closePanel"
    />

    <!-- 土石方区域点击气泡窗 -->
    <div
      v-if="zoneTag.visible"
      class="zone-tag"
      :style="{ left: zoneTag.x + 'px', top: zoneTag.y + 'px', position: 'fixed' }"
    >
      <div
        class="zone-tag__bar"
        :style="{ background: zoneTag.type === 'cut' ? '#266FFF' : '#FF4444' }"
      ></div>
      <div class="zone-tag__content">
        <div class="zone-tag__label">{{ zoneTag.label }}</div>
        <div class="zone-tag__area">面积：{{ zoneTag.area }} m²</div>
      </div>
    </div>

    <!-- 道路中心线图例 -->
    <div v-if="centerLegendVisible" class="center-line-legend">
      <div class="legend-title">中心线对比</div>
      <div class="legend-item">
        <span class="legend-dot" style="background:#1F6BFF"></span>
        <span>施工道路中心线</span>
      </div>
      <div class="legend-item">
        <span class="legend-dot" style="background:#0BFF41"></span>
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

    <!-- 路径偏移图例 -->
    <div v-if="pathOffsetLegendVisible" class="center-line-legend">
      <div class="legend-title">路径偏移</div>
      <div class="legend-item">
        <span class="legend-block" style="background: #EAB308"></span>
        <span>施工道路</span>
      </div>
      <div class="legend-item">
        <span class="legend-block" style="background: #22D3EE"></span>
        <span>设计道路</span>
      </div>
      <div v-if="pathOffsetStat" class="legend-stat">
        <div class="stat-row">
          <span class="stat-label">施工面积</span>
          <span class="stat-val">{{ pathOffsetStat.constructionArea }} m²</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">设计面积</span>
          <span class="stat-val">{{ pathOffsetStat.designArea }} m²</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">偏移面积</span>
          <span class="stat-val" :style="{ color: pathOffsetStat.deviationValue < 0 ? '#EF4444' : '#22C55E' }">
            {{ pathOffsetStat.offsetArea }} m²
          </span>
        </div>
        <div class="stat-row">
          <span class="stat-label">合格状态</span>
          <span class="stat-val" :style="{ color: pathOffsetStat.surveypointStatus === '合格' ? '#22C55E' : '#EF4444' }">
            {{ pathOffsetStat.surveypointStatus }}
          </span>
        </div>
      </div>
    </div>

    <!-- 纵断高程图例 -->
    <div v-if="longitudinalLegendVisible" class="center-line-legend">
      <div class="legend-title">纵断高程对比</div>
      <div class="legend-item">
        <span class="legend-dot" style="background:#0066ff"></span>
        <span>实测高程线（蓝色）</span>
      </div>
      <div class="legend-item">
        <span class="legend-dot" style="background:#00cc44"></span>
        <span>设计高程线（绿色）</span>
      </div>
      <div v-if="longitudinalStat" class="legend-stat">
        <div class="stat-row">
          <span class="stat-label">采样点数</span>
          <span class="stat-val">{{ longitudinalStat.totalSamples }}</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">合格数</span>
          <span class="stat-val" style="color:#22C55E">{{ longitudinalStat.qualifiedSamples }}</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">不合格数</span>
          <span class="stat-val" style="color:#EF4444">{{ longitudinalStat.unqualifiedSamples }}</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">合格率</span>
          <span class="stat-val" :style="{ color: longitudinalStat.qualificationRate >= 100 ? '#22C55E' : '#EF4444' }">
            {{ longitudinalStat.qualificationRate }}%
          </span>
        </div>
        <div class="stat-row">
          <span class="stat-label">最大偏差</span>
          <span class="stat-val">{{ longitudinalStat.maxValue }} mm</span>
        </div>
        <div class="stat-row">
          <span class="stat-label">最小偏差</span>
          <span class="stat-val">{{ longitudinalStat.minValue }} mm</span>
        </div>
      </div>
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
      :visible="measurePopup.visible"
      :x="measurePopup.x"
      :y="measurePopup.y"
      :indicator="measurePopup.indicator"
      :stats="measurePopup.stats"
      :feature="measurePopup.feature"
      @close="closeMeasurePopup"
    />

    <div id="potree_render_area"></div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { ElMessage } from 'element-plus'
import * as THREE from 'three'
import * as api from '@/api/modules/pointcloud'
import EarthworkPanel from '@/components/earthwork-panel/index2.vue'
import SurveyMeasurementPopup from '@/components/survey-measurement-popup/index.vue'
import SurveyPointListPanel from '@/components/survey-point-list-panel/index.vue'
import Head from '@/layout/components/Head.vue'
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
  buildCenterLines,
  disposeCenterLines,
} from '@/utils/potreeCenterLineUtils.js'
import {
  buildLongitudinalElevationLines,
  disposeLongitudinalElevationLines,
  hitTestLongitudinalElevationPoints,
} from '@/utils/potreeLongitudinglElevationUtils.js'
import { useRoute, useRouter } from 'vue-router'
import { MOCK_DATA, data as RAW_DATA, data2 as RAW_DATA2 } from '@/mock/mock.js'

const route  = useRoute()
const router = useRouter()

// ─────────────────────────────────────────────────────────────
// 新格式适配器
// ─────────────────────────────────────────────────────────────

const _GEOM_TYPE_MAP = {
  width:                  'LineString',
  thickness:              'Point',
  longitudinal_elevation: 'Point',
  center_offset:          'LineString',
  path_offset:            'Polygon',
}

let _earthBgClick      = null
let _earthBgMouseDown  = null

const _normalizeMockData = (raw) => {
  const result  = {}
  const fdParam = raw?.data?.fd_param ?? []
  for (const entry of fdParam) {
    const code     = entry.code
    const geomType = _GEOM_TYPE_MAP[code]
    if (!geomType) continue
    result[code] = {
      comparisonIndicators: [entry.comparisonIndicators],
      geojson: {
        type: 'FeatureCollection',
        features: (entry.geometry ?? []).map(item => {
          let actualType = geomType
          if (code === 'path_offset') {
            actualType = typeof item.coordinates?.[0]?.[0]?.[0] === 'number'
              ? 'Polygon'
              : 'MultiPolygon'
          }
          return {
            type: 'Feature',
            geometry: { type: actualType, coordinates: item.coordinates },
            properties: item.properties,
          }
        }),
      },
    }
  }
  return result
}

const _normalizeEarthwork = (raw) => {
  const entry = raw?.data?.fd_param?.find(p => p.code === 'earthwork_volume')
  if (!entry) return null
  return {
    cutFillZones: (entry.geometry ?? []).map(item => ({
      ...item.properties,
      geometry: { type: 'Polygon', coordinates: item.coordinates },
    })),
    volumeSummary:        entry.volumeSummary,
    comparisonIndicators: [entry.comparisonIndicators],
  }
}

// 工序 → 原始数据映射（新增工序时在此扩展）
const PROCESS_DATA_MAP = {
  earthwork: RAW_DATA,
  dian_ceng: RAW_DATA2,
}

// fd_param.code → 对比指标下拉选项映射
const _FD_CODE_TO_OPTION = {
  width:                  { label: '宽度',     value: 'road_width'             },
  thickness:              { label: '厚度',     value: 'road_thickness'         },
  longitudinal_elevation: { label: '纵断高程', value: 'longitudinal_elevation' },
  center_offset:          { label: '中线偏移', value: 'center_offset'          },
  path_offset:            { label: '路径偏移', value: 'path_offset'            },
  earthwork_volume:       { label: '土石方',   value: 'earthwork'              },
}

// ROAD_DATA 随工序切换而更新，声明为 let 以便重新赋值
let ROAD_DATA = {}

// ─────────────────────────────────────────────────────────────
// 常量
// ─────────────────────────────────────────────────────────────
const POINT_BUDGET = 700_000
const LRU_KEEP_PTS = 400_000
const LRU_CLEAN_MS = 8_000

// ── head ──────────────────────────────────────────────────────
const activePotreeMenu = ref('road')

const potreeMenus = [
  { name: '数据总览', key: 'overview' },
  { name: '道路工程', key: 'road'     },
  { name: '风机基础', key: 'fanBase'  },
  { name: '吊装平台', key: 'lifting'  },
  { name: '升压站',   key: 'booster'  },
]

const handlePotreeMenuClick = (item) => {
  if (item.key === 'road') return
  if (item.key === 'overview') {
    activePotreeMenu.value = item.key
    router.push('/cesium')
    return
  }
  ElMessage({ message: '暂无数据', type: 'warning', duration: 2000 })
}

// ── Potree 实例与状态 ─────────────────────────────────────────
let viewer            = null
let currentPointCloud = null
let shapeNode         = null

let _visibilityHandler = null
let _lruCleanupTimer   = null

// ── 相机视角保存（切换点云时保留当前视角）────────────────────
// Potree viewer.scene.view 有 position / yaw / pitch / radius
let _savedCameraState = null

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

// ── 面板 ──────────────────────────────────────────────────────
const panelVisible            = ref(false)
const panelLoading            = ref(false)
const centerLegendVisible     = ref(false)
const centerOffsetStat        = ref(null)
const pathOffsetLegendVisible = ref(false)
const pathOffsetStat          = ref(null)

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

// ── 视图模式按钮栏 ────────────────────────────────────────────
const activeViewMode = ref(null)   // 'data' | 'current' | 'previous' | 'analysis'
const eyeVisible     = ref({ current: true, previous: true, analysis: true })

// ── 宽度线段 ──────────────────────────────────────────────────
let widthMeasures        = []
let _widthClickHandler   = null
let _widthDownHandler    = null
let _widthDownX = 0, _widthDownY = 0
let _widthRebuildTimer   = null
let _widthFeatureCenters = []

// ── 厚度球体 ──────────────────────────────────────────────────
let thicknessSpheres       = []
let _thicknessClickHandler = null
let _thicknessDownHandler  = null
let _thicknessDownX = 0, _thicknessDownY = 0
let _thicknessFeatureCenters = []

// ── 路径偏移面 ────────────────────────────────────────────────
let pathOffsetMeshes = []

// ── 填挖方面（新：Overlay Canvas）────────────────────────────
let earthworkMeshObjects = []

// ── 土石方气泡窗 ──────────────────────────────────────────────
const zoneTag = ref({ visible: false, x: 0, y: 0, type: '', label: '', area: 0 })
let _zoneTagCenter = null
let _zoneTagAnimId = null

const startZoneTagTracking = (worldPos) => {
  _zoneTagCenter = worldPos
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
      zoneTag.value.x = r.left + p.x
      zoneTag.value.y = r.top  + p.y - 90
    }
    _zoneTagAnimId = requestAnimationFrame(tick)
  }
  _zoneTagAnimId = requestAnimationFrame(tick)
}

const stopZoneTagTracking = () => {
  if (_zoneTagAnimId != null) { cancelAnimationFrame(_zoneTagAnimId); _zoneTagAnimId = null }
}

// ── 道路中心线 ────────────────────────────────────────────────
let _centerLineObjects = []

// ── 纵断线高程 ────────────────────────────────────────────────
let _longitudinalHandle       = null
let _longitudinalClickHandler = null
let _longitudinalDownHandler  = null
let _longitudinalDownX = 0, _longitudinalDownY = 0
let _longitudinalFeatureCenters = []

const longitudinalLegendVisible = ref(false)
const longitudinalStat          = ref(null)

// ── 统一弹框 ──────────────────────────────────────────────────
const measurePopup = ref({
  visible: false, x: 0, y: 0,
  indicator: '',
  stats: null,
  feature: null,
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

const transJsonData    = (json) => JSON.parse(json)
const buildMetadataUrl = (localPath, type) => {
  const baseUrl = 'http://172.16.12.155:9821/huadian'
  const key     = 'huadian/'
  const idx     = localPath.indexOf(key)
  if (idx === -1) return `${baseUrl}/metadata.json`
  const sub = localPath.slice(idx + key.length)
  return type === 'shp' ? `${baseUrl}/${sub}` : `${baseUrl}/${sub}/metadata.json`
}

// ─────────────────────────────────────────────────────────────
// GeoJSON feature 3D 中心点提取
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

// 当前工序的原始数据（ref），切换工序时更新，驱动下方 indicatorOptions 联动
const currentRawData = ref(null)

// 对比指标选项：从当前工序数据的 fd_param 中动态派生
// 哪些 code 存在就显示哪些，不存在的不出现（如土石方工序无厚度则不显示厚度）
const indicatorOptions = computed(() => {
  const fdParam = currentRawData.value?.data?.fd_param ?? []
  return fdParam
    .map(entry => _FD_CODE_TO_OPTION[entry.code])
    .filter(Boolean)
})

const selectedIndicatorLabel = computed(() =>
  indicatorOptions.value.find(o => o.value === selectedIndicator.value)?.label ?? ''
)

const filteredTasks = computed(() => {
  if (!selectedRoad.value || !selectedProcess.value || !Array.isArray(mockData.value)) return []
  return mockData.value.filter(
    item => item.roadName === selectedRoad.value && item.processCode === selectedProcess.value
  )
})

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
  closeMeasurePopup()
  unloadDianCengAll()
}

// ─────────────────────────────────────────────────────────────
// 下拉框事件
// ─────────────────────────────────────────────────────────────
// 工序 → 点云 URL 映射（后期可改为接口动态获取）
const PROCESS_CLOUD_URL = {
  earthwork: 'http://172.16.12.155:19001/yunnan-public/X21/cloud.js',
  dian_ceng: 'http://172.16.12.155:19001/yunnan-public/X21/cloud.js',
}

const onRoadChange = (val) => {
  selectedProcess.value   = null
  selectedIndicator.value = null
  clearAllLayers()
  // 路段切换只清理，不加载点云；选择工序后再加载
  if (!val) unloadPointCloud()
}

const onProcessChange = (val) => {
  selectedIndicator.value = null
  activeViewMode.value    = null
  eyeVisible.value        = { current: true, previous: true, analysis: true }
  clearAllLayers()
  if (!val) {
    unloadPointCloud()
    ROAD_DATA = {}
    currentRawData.value = null
    return
  }
  // 根据工序切换数据源，动态生成对比指标选项
  const raw = PROCESS_DATA_MAP[val] ?? null
  ROAD_DATA = _normalizeMockData(raw)
  currentRawData.value = raw
  // 根据工序加载对应点云
  const url = PROCESS_CLOUD_URL[val]
  if (url) loadPointCloud(url)
}

const onIndicatorChange = (val) => {
  clearAllLayers()
  panelVisible.value              = false
  centerLegendVisible.value       = false
  pathOffsetLegendVisible.value   = false
  longitudinalLegendVisible.value = false
  centerOffsetStat.value          = null
  pathOffsetStat.value            = null
  longitudinalStat.value          = null
  tiffArr.value                   = null

  if (!val) return

  if (val === 'road_width') {
    loadWidthLines(ROAD_DATA.width.geojson)

  } else if (val === 'road_thickness') {
    loadThicknessSpheres(ROAD_DATA.thickness.geojson)

  } else if (val === 'longitudinal_elevation') {
    loadLongitudinalElevation(ROAD_DATA.longitudinal_elevation.geojson)
    longitudinalLegendVisible.value = true
    const _stat = ROAD_DATA.longitudinal_elevation.comparisonIndicators?.[0] ?? null
    longitudinalStat.value = _stat
    if (_stat) {
      const deviations = (ROAD_DATA.longitudinal_elevation.geojson.features ?? [])
        .map(f => {
          const fz = f.geometry.coordinates[2]
          const dv = f.properties.designValue
          return (fz - dv) * 1000
        })
        .filter(v => Number.isFinite(v))
      if (deviations.length) {
        deviations.sort((a, b) => Math.abs(b) - Math.abs(a))
        longitudinalStat.value = {
          ..._stat,
          maxValue: +deviations[0].toFixed(1),
          minValue: +deviations[deviations.length - 1].toFixed(1),
        }
      }
    }

  } else if (val === 'center_offset') {
    loadCenterLines(ROAD_DATA.center_offset.geojson)
    centerLegendVisible.value = true
    const surveyFeature = ROAD_DATA.center_offset.geojson.features[0]
    centerOffsetStat.value = surveyFeature?.properties ?? null

  } else if (val === 'path_offset') {
    loadPathOffsetMeshes(ROAD_DATA.path_offset.geojson)
    pathOffsetLegendVisible.value = true
    pathOffsetStat.value = ROAD_DATA.path_offset.comparisonIndicators?.[0] ?? null

  } else if (val === 'earthwork') {
    const earthData = _normalizeEarthwork(currentRawData.value)
    tiffArr.value      = earthData
    panelVisible.value = true
    if (earthData) loadEarthworkMeshes(earthData.cutFillZones)
  }
}

// ─────────────────────────────────────────────────────────────
// 数据获取
// ─────────────────────────────────────────────────────────────
const getMountedData = async () => {
  roadLoading.value = true
  try {
    mockData.value = MOCK_DATA
  } catch (err) {
    console.error('[getMountedData]', err)
    mockData.value = []
  } finally {
    roadLoading.value = false
  }
}

// ─────────────────────────────────────────────────────────────
// 面板
// ─────────────────────────────────────────────────────────────
const closePanel = () => {
  panelVisible.value      = false
  panelLoading.value      = false
  selectedIndicator.value = null
  clearEarthworkMeshes()
  closeMeasurePopup()
  stopZoneTagTracking()
  _zoneTagCenter        = null
  zoneTag.value.visible = false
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
        stats:     ROAD_DATA.width.comparisonIndicators?.[0] ?? null,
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
  if (_widthRebuildTimer !== null) {
    clearTimeout(_widthRebuildTimer)
    _widthRebuildTimer = null
  }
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
        stats:     ROAD_DATA.thickness.comparisonIndicators?.[0] ?? null,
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
        stats:     ROAD_DATA.path_offset.comparisonIndicators?.[0] ?? null,
        feature,
      }
    },
  })
}

const clearPathOffsetMeshes = () => {
  disposePathOffsetMeshes(pathOffsetMeshes, viewer)
  pathOffsetMeshes = []
  pathOffsetLegendVisible.value = false
  pathOffsetStat.value          = null
  closeMeasurePopup()
}

// ─────────────────────────────────────────────────────────────
// 填挖方面（Overlay Canvas）：加载与清理
// ─────────────────────────────────────────────────────────────
const loadEarthworkMeshes = (cutFillZones) => {
  if (!viewer || !cutFillZones?.length) return
  const gl = viewer.renderer.domElement
  let _eDownX = 0, _eDownY = 0
  _earthBgMouseDown = (e) => { _eDownX = e.clientX; _eDownY = e.clientY }
  _earthBgClick = (e) => {
    if (Math.sqrt((e.clientX - _eDownX) ** 2 + (e.clientY - _eDownY) ** 2) > 5) return
    zoneTag.value.visible = false
    stopZoneTagTracking()
    _zoneTagCenter = null
  }
  gl.addEventListener('mousedown', _earthBgMouseDown)
  gl.addEventListener('click', _earthBgClick)
  earthworkMeshObjects = buildEarthworkMeshes(cutFillZones, viewer, {
    onZoneClick: (zone, screenX, screenY) => {
      zoneTag.value = {
        visible: true,
        x:       screenX,
        y:       screenY - 90,
        type:    zone.type,
        label:   zone.type === 'cut' ? '挖方' : '填方',
        area:    zone.area,
      }
      const coords = zone.geometry?.coordinates?.[0]
      if (coords?.length) {
        const center = calcCentroid3D(coords)
        startZoneTagTracking(center)
      }
      panelVisible.value = true
    },
  })
}

const clearEarthworkMeshes = () => {
  const gl = viewer?.renderer?.domElement
  if (gl) {
    if (_earthBgClick)     gl.removeEventListener('click',     _earthBgClick)
    if (_earthBgMouseDown) gl.removeEventListener('mousedown', _earthBgMouseDown)
  }
  _earthBgClick     = null
  _earthBgMouseDown = null
  disposeEarthworkMeshes(earthworkMeshObjects, viewer)
  earthworkMeshObjects = []
  stopZoneTagTracking()
  _zoneTagCenter       = null
  zoneTag.value.visible = false
}

// ─────────────────────────────────────────────────────────────
// 道路中心线：加载与清理
// ─────────────────────────────────────────────────────────────
const loadCenterLines = (geojson) => {
  if (!viewer || !geojson?.features?.length) return
  _centerLineObjects = buildCenterLines(geojson, viewer, ['#1F6BFF', '#0BFF41'])
}

const clearCenterLines = () => {
  disposeCenterLines(_centerLineObjects, viewer)
  _centerLineObjects = []
  centerLegendVisible.value = false
  centerOffsetStat.value    = null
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
    const props = hitTestLongitudinalElevationPoints(viewer, _longitudinalHandle, e, _longitudinalDownX, _longitudinalDownY)

    if (props) {
      measurePopup.value = {
        visible:   true,
        x:         e.clientX,
        y:         e.clientY,
        indicator: 'longitudinal_elevation',
        stats:     ROAD_DATA.longitudinal_elevation.comparisonIndicators?.[0] ?? null,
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
  _longitudinalHandle             = null
  longitudinalLegendVisible.value = false
  longitudinalStat.value          = null
  closeMeasurePopup()
}

// ─────────────────────────────────────────────────────────────
// 垫层点云管理
// ─────────────────────────────────────────────────────────────

// 视图模式 → 点云 URL（每个模式一个点云）
// 后期改为接口动态获取时只修改此映射或替换 getViewModeUrl 函数
const VIEW_MODE_CLOUD_URL = {
  data:     null,                                                        // 恢复工序主点云
  current:  'http://172.16.12.155:19001/yunnan-public/X21/cloud.js',           // 当前工序
  previous: 'http://172.16.12.155:19001/yunnan-public/X21/cloud.js',           // 上一工序
  analysis: null,                                                        // 预留
}

/**
 * 视图模式按钮点击
 * - data     → 恢复当前工序对应的主点云
 * - current  → 加载当前工序点云（X21r），保留视角
 * - previous → 加载上一工序点云（X21d），保留视角
 * - analysis → 预留
 */
const onViewModeClick = (mode) => {
  activeViewMode.value = mode

  if (mode === 'data') {
    // 恢复到工序对应点云
    const url = PROCESS_CLOUD_URL[selectedProcess.value]
    if (url) loadPointCloud(url)
    return
  }

  const url = VIEW_MODE_CLOUD_URL[mode]
  if (url) {
    loadPointCloud(url)
    eyeVisible.value[mode] = true
  }

  if (mode === 'analysis') {
    // 预留：触发指标层展示
  }
}

/**
 * 眼睛图标：切换当前已加载主点云的可见性，不卸载、不重新加载
 */
const toggleEyeVisible = (mode) => {
  eyeVisible.value[mode] = !eyeVisible.value[mode]
  if (currentPointCloud) {
    currentPointCloud.visible = eyeVisible.value[mode]
  }
}

/**
 * 清理所有垫层点云（现已统一通过 currentPointCloud 管理，此函数保留兼容）
 */
const unloadDianCengAll = () => {
  // 点云现在统一通过 currentPointCloud 管理，无需单独卸载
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
/**
 * 加载单个点云
 * @param {string} url     - 点云 cloud.js 地址（必填）
 * @param {Function} onReady - 加载完成回调（可选）
 */
const loadPointCloud = (url, onReady) => {
  if (!viewer || !url) return

  // 切换前保存视角（已有点云时才保存，首次加载不保存）
  const isSwitch = !!currentPointCloud
  if (isSwitch) saveCameraState()

  if (currentPointCloud) unloadPointCloud()

  Potree.loadPointCloud(url, pointCloudName.value, async e => {
    currentPointCloud = e.pointcloud
    viewer.scene.addPointCloud(currentPointCloud)
    const mat = currentPointCloud.material
    mat.size = 1
    mat.pointSizeType = Potree.PointSizeType.ADAPTIVE

    // 首次加载 fitToScreen，切换时还原视角
    if (_savedCameraState) {
      restoreCameraState()
    } else {
      viewer.fitToScreen()
    }

    startLruCleanup()

    const worldBb = currentPointCloud.boundingBox
      ?.clone()
      .applyMatrix4(currentPointCloud.matrixWorld)
    if (worldBb) sceneGroundZ = worldBb.min.z

    onReady?.()
  })
}

const unloadPointCloud = () => {
  if (!viewer) return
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
  // loadPointCloud()
})

onUnmounted(() => {
  clearAllLayers()
  stopZoneTagTracking()
  stopMeasurePopupTracking()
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
/* ── 土石方气泡窗 ─────────────────────────────────────────── */
.zone-tag {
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
  align-items: center;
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

/* ── 图例浮层 ─────────────────────────────────────────────── */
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
.legend-block {
  display: inline-block;
  width: 24px;
  height: 14px;
  border-radius: 3px;
  flex-shrink: 0;
  border: 1px solid rgba(255,255,255,0.25);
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

.thickness-popup {
  position: fixed;
  z-index: 3000;
  min-width: 200px;
  padding: 10px 14px 12px;
  background: rgba(10, 20, 40, 0.90);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 8px;
  color: #e8eaf0;
  font-size: 13px;
  backdrop-filter: blur(6px);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
  transform: translate(-50%, calc(-100% - 12px));
  pointer-events: auto;
}
.thickness-popup__close {
  position: absolute;
  top: 6px; right: 8px;
  cursor: pointer;
  color: rgba(255,255,255,0.5);
  font-size: 16px;
  line-height: 1;
}
.thickness-popup__close:hover { color: #fff; }
.thickness-popup__title {
  font-size: 13px;
  font-weight: 600;
  color: #fff;
  margin-bottom: 8px;
  padding-bottom: 6px;
  border-bottom: 1px solid rgba(255,255,255,0.15);
  padding-right: 16px;
}

/* ── 视图模式按钮栏 ───────────────────────────────────────── */
.view-mode-bar {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 5px 8px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.7);
  height: 36px;
}

.view-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: #333;
  font-size: 13px;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s, color 0.15s;
  line-height: 1.4;
}

.view-btn:hover {
  background: rgba(38, 111, 255, 0.12);
  color: #266fff;
}

.view-btn--active {
  background: rgba(38, 111, 255, 0.18);
  color: #266fff;
  font-weight: 600;
}

.view-btn__eye {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 3px;
  flex-shrink: 0;
  color: inherit;
  transition: opacity 0.15s;
}

.view-btn__eye:hover {
  opacity: 0.65;
}
</style>
