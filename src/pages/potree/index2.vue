<template>
  <div class="potree_container" style="position: absolute; width: 100%; height: 100%; left: 0; top: 0">

    <!-- ══ 筛选条：返回项目 + 各模式选数入口 + 数据条 ══ -->
    <div class="select-btn">
      <button type="button" class="back-project-btn" @click="backToProject">
        <span class="back-project-btn__mark" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="14" height="14">
            <path
              d="M10.4 3.2 5.6 8l4.8 4.8"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </span>
        <span>返回项目</span>
      </button>

      <!-- 道路模式：类型 / 路段 / 工序 / 指标 -->
      <template v-if="!isCustomMode">
        <div class="select-item">
          <img class="select-icon" src="@/assets/img/icon/road-icon.png" alt="道路类型">
          <span class="select-label">道路类型</span>
          <el-select
            v-model="selectedRoadType"
            placeholder="请选择道路类型"
            :loading="roadLoading"
            clearable
            popper-class="select-btn-popper"
            @change="onRoadTypeChange"
            class="select-control"
          >
            <el-option v-for="item in roadTypeOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </div>
        <div class="select-item">
          <img class="select-icon" src="@/assets/img/icon/road-icon.png" alt="路段">
          <span class="select-label">路段名称</span>
          <el-select
            v-model="selectedRoad"
            placeholder="请选择路段名称"
            :disabled="!selectedRoadType"
            clearable
            popper-class="select-btn-popper"
            @change="onRoadChange"
            class="select-control"
          >
            <el-option v-for="item in roadOptions" :key="item.value" :label="item.label" :value="item.value" />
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
            popper-class="select-btn-popper"
            @change="onProcessChange"
            class="select-control"
          >
            <el-option v-for="item in processOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </div>
        <div class="select-item">
          <img class="select-icon" src="@/assets/img/icon/duibi-icon.png" alt="指标">
          <span class="select-label">对比指标</span>
          <el-select
            v-model="selectedIndicator"
            placeholder="请选择对比指标"
            :disabled="!selectedProcess || !indicatorOptions.length"
            clearable
            popper-class="select-btn-popper"
            @change="onIndicatorChange"
            class="select-control"
          >
            <el-option v-for="item in indicatorOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </div>
      </template>

      <!-- 风机基础：路径 / 工序 / 指标 -->
      <template v-else-if="isFoundationMode">
        <div class="select-item">
          <img class="select-icon" src="@/assets/img/icon/road-icon.png" alt="道路路径">
          <span class="select-label">道路路径</span>
          <el-select
            v-model="foundationPath"
            class="select-control"
            popper-class="select-btn-popper"
            @change="onFoundationPathChange"
          >
            <el-option v-for="item in foundationPathOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </div>
        <div class="select-item">
          <img class="select-icon" src="@/assets/img/icon/gongxu-icon.png" alt="施工工序">
          <span class="select-label">施工工序</span>
          <el-select
            v-model="foundationProcess"
            class="select-control"
            popper-class="select-btn-popper"
            :disabled="!foundationPath"
            @change="onFoundationProcessChange"
          >
            <el-option v-for="item in foundationProcessOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </div>
        <div class="select-item">
          <img class="select-icon" src="@/assets/img/icon/duibi-icon.png" alt="对比指标">
          <span class="select-label">对比指标</span>
          <el-select
            v-model="foundationIndicator"
            class="select-control"
            popper-class="select-btn-popper"
            :disabled="!foundationProcess"
            @change="onFoundationIndicatorChange"
          >
            <el-option v-for="item in foundationIndicatorOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </div>
      </template>

      <!-- 吊装 / 升压：保留现有 Tab，不改成下拉 -->
      <div v-else-if="currentConfig" class="custom-tab-bar">
        <button
          v-for="tab in currentConfig.tabs"
          :key="tab.key"
          class="custom-tab"
          :class="{ 'custom-tab--active': activeCustomTab === tab.key }"
          @click="switchCustomTab(tab.key)"
        >{{ tab.label }}</button>
      </div>

      <ProcessViewTabs
        v-if="processViewTabsVisible"
        :mode="processViewMode"
        :previous-disabled="previousProcessDisabled"
        @change="onProcessViewTabChange"
      />
    </div>

    <!-- 点云加载状态提示 -->
    <div v-if="isCustomMode && customLoading" class="custom-loading">
      <span>点云加载中…</span>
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
      :visible="measurePopup.visible && measurePopup.indicator !== 'rebar'"
      :x="measurePopup.x"
      :y="measurePopup.y"
      :indicator="measurePopup.indicator"
      :stats="measurePopup.stats"
      :feature="measurePopup.feature"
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

    <div id="potree_render_area" :style="{ backgroundImage: `url(${taikongBg})` }"></div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { ElMessage } from 'element-plus'
import * as THREE from 'three'
import * as api from '@/api/modules/pointcloud'
import * as projectApi from '@/api/modules/project'
import EarthworkPanel from '@/components/earthwork-panel/index2.vue'
import ProcessViewTabs from '@/components/process-view-tabs/index.vue'
import SurveyMeasurementPopup from '@/components/survey-measurement-popup/index.vue'
import taikongBg from '@/assets/img/home/taikong.jpeg'
import SurveyPointListPanel from '@/components/survey-point-list-panel/index.vue'
import RebarPanel from '@/components/rebar-panel/index.vue'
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
import foundationMockResponse from './foundationMockData.js'
import foundationRebarMockResponse from './foundationRebarMockData.js'
import foundationThicknessMockResponse from './foundationThicknessMockData.js'
import {
  buildCenterLines,
  disposeCenterLines,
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
import {
  getFoundationOperator,
  toPotreeMetadataUrl,
} from '@/utils/foundationRebarData.js'

import { applyLeftPanRightRotate } from '@/utils/potreeOrbitMouseUtils.js'
import { fitPointCloudNorth45 } from '@/utils/potreeViewFitUtils.js'
import {
  applyProcessViewTab,
  getPreviousProcessValue,
  isProcessViewTabsVisible,
} from '@/utils/potreeDefaultSelection.js'

import { useRoute, useRouter } from 'vue-router'

const route  = useRoute()
const router = useRouter()

// ─────────────────────────────────────────────────────────────
// 非道路模式配置表（统一入口，后续扩展只加这里）
// key       = route.query.pageType 的值（Layout 跳转时带入）
// tabs[]    = 每个 Tab 的 key / 显示文字 / 点云 URL 列表
//   urls 一项 → 单点云；多项 → 并行加载（首项 fit，其余静默追加）
// defaultTab = 进入该模式时自动激活的 tab key
// ─────────────────────────────────────────────────────────────
const PAGE_TYPE_CONFIG = {
  // 风机基础
  foundation: {
    tabs: [
      { key: 'top',    label: '上部', urls: ['http://localhost:5050/clouds/top/cloud.js']    },
      { key: 'bottom', label: '下部', urls: ['http://localhost:5050/clouds/bottom/cloud.js'] },
      { key: 'all',    label: '全部', urls: [
        'http://localhost:5050/clouds/top/cloud.js',
        'http://localhost:5050/clouds/bottom/cloud.js',
      ]},
    ],
    defaultTab: 'top',
  },
  // 吊装平台（URL 待对接后替换）
  lifting: {
    tabs: [
      { key: 'top',    label: '上部', urls: ['http://localhost:5050/clouds/lifting/top/cloud.js']    },
      { key: 'bottom', label: '下部', urls: ['http://localhost:5050/clouds/lifting/bottom/cloud.js'] },
      { key: 'all',    label: '全部', urls: [
        'http://localhost:5050/clouds/lifting/top/cloud.js',
        'http://localhost:5050/clouds/lifting/bottom/cloud.js',
      ]},
    ],
    defaultTab: 'top',
  },
  // 升压站（URL 待对接后替换）
  booster: {
    tabs: [
      { key: 'view', label: '全览', urls: ['http://localhost:5050/clouds/booster/cloud.js'] },
    ],
    defaultTab: 'view',
  },
}

// ─────────────────────────────────────────────────────────────
// 当前页面类型（'road' 表示道路模式，其余均为非道路模式）
// 优先读 route.query.pageType，其次从路由名/路径自动匹配
// ─────────────────────────────────────────────────────────────
const currentPageType = computed(() => {
  const q = String(route.query.pageType ?? route.query.type ?? '')
  if (q && PAGE_TYPE_CONFIG[q]) return q
  const name = String(route.name ?? '').toLowerCase()
  for (const key of Object.keys(PAGE_TYPE_CONFIG)) {
    if (name.includes(key)) return key
  }
  const path = String(route.path).toLowerCase()
  for (const key of Object.keys(PAGE_TYPE_CONFIG)) {
    if (path.includes(key)) return key
  }
  return 'road'
})

// 非道路模式开关（隐藏下拉框，显示 Tab 栏）
const isCustomMode  = computed(() => currentPageType.value !== 'road')
const isFoundationMode = computed(() => currentPageType.value === 'foundation')
// 当前非道路模式的配置项
const currentConfig = computed(() => PAGE_TYPE_CONFIG[currentPageType.value] ?? null)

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
  center_offset:          { label: '中线偏移', value: 'center_offset'          },
  path_offset:            { label: '路径偏移', value: 'path_offset'            },
  earthwork_volume:       { label: '土石方',   value: 'earthwork'              },
}

/**
 * 将 callBackDTOList（array of arrays）按 code 聚合：
 *   - geometry 全部合并
 *   - comparisonIndicators / volumeSummary 取第一个非空值
 *   - output_files 全部合并（potree 用于取点云路径）
 */
const _parseApiData = (responseData) => {
 const candidates = [
  responseData,
  responseData?.data,
  responseData?.data?.data,
]

const groups = candidates
  .map(source =>
    source?.data?.processCurrentData?.callBackDTOList ??
    source?.processCurrentData?.callBackDTOList
  )
  .find(list => Array.isArray(list) && list.length > 0) ?? []

  // 提取 Potree 点云路径
  let potreeUrl = null

  for (const group of groups) {
    if (!Array.isArray(group)) continue

    const potreeEntry = group.find(entry => entry?.code === 'potree')
    if (!potreeEntry) continue

    const potreeFile = (potreeEntry.output_files ?? []).find(
      file => typeof file === 'string' && file.trim()
    )

    if (potreeFile) {
      const base = potreeFile.replace(/\/+$/, '')
      potreeUrl = base.endsWith('/metadata.json')
        ? base
        : `${base}/metadata.json`

      break
    }
  }

  // 找到包含非 Potree 数据的第一组。
  // Potree 与指标在同一组时，不排除整组。
  const dataGroup =
    groups.find(group =>
      Array.isArray(group) &&
      group.some(entry => entry?.code && entry.code !== 'potree')
    ) ?? []

  // 按 code 整理指标数据；只跳过 potree 记录本身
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

  return { grouped, potreeUrl }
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

// 风机基础本地模拟数据适配器：后续接口返回 fd_param 时可直接替换数据源
const _buildFoundationData = (response) => {
  return {
    potree:    getFoundationOperator(response, 'potree'),
    earthwork: getFoundationOperator(response, 'earthwork_volume'),
    dimension: getFoundationOperator(response, 'struct_dim'),
    rebar:     getFoundationOperator(response, 'rebar'),
  }
}

const _buildFoundationThicknessData = (response) => {
  const entry = response?.data?.fd_param?.find(item => item.code === 'thickness')
  if (!entry) return null
  return {
    comparisonIndicators: entry.comparisonIndicators ? [entry.comparisonIndicators] : [],
    geojson: {
      type: 'FeatureCollection',
      features: (entry.geometry ?? []).map(item => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: item.coordinates },
        properties: item.properties ?? {},
      })),
    },
  }
}


// ─────────────────────────────────────────────────────────────
// 常量
// ─────────────────────────────────────────────────────────────
const POINT_BUDGET = 7_700_000
const FOUNDATION_POINT_CLOUD_URL =
  'https://yn-rustfs.wh-ge.com/yunnan-public/F04011260114/metadata.json'
const FOUNDATION_THICKNESS_POINT_CLOUD_URL =
  'https://yn-rustfs.wh-ge.com/yunnan-public/F04021260116/metadata.json'

const LRU_KEEP_PTS = 400_000
const LRU_CLEAN_MS = 8_000

// ── Potree 实例与状态 ─────────────────────────────────────────
let viewer            = null
let currentPointCloud = null
let currentPointCloudUrl = null
let shapeNode         = null
let foundationCloudSwitchToken = 0

let _visibilityHandler = null
let _lruCleanupTimer   = null

let _earthBgClick     = null
let _earthBgMouseDown = null

// ── 相机视角保存 ──────────────────────────────────────────────
let _savedCameraState = null

// 上一次加载点云对应的道路标识（roadType::roadName）
// 用于切换道路后判断是否需要恢复视角
let _lastCloudRoadKey = null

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

// 当前选择的道路标识（类型 + 路段名）
const getCurrentRoadKey = () => {
  if (!selectedRoadType.value || !selectedRoad.value) return null
  return `${selectedRoadType.value}::${selectedRoad.value}`
}

// 切换道路（类型或路段）时统一处理：
//   ① 清空叠加图层
//   ② 保存当前视角（供同一条道路重新选工序时恢复）
//   ③ 卸载点云
const onRoadSwitchCleanup = () => {
  clearAllLayers()
  if (currentPointCloud) saveCameraState()
  unloadPointCloud()
}

// ── 面板 ──────────────────────────────────────────────────────
const panelVisible            = ref(false)
const panelLoading            = ref(false)
const centerLegendVisible     = ref(false)
const centerOffsetStat        = ref(null)
const pathOffsetLegendVisible = ref(false)
const pathOffsetStat          = ref(null)

const pointCloudName = ref('pointcloud')
const tiffArr        = ref(null)
let sceneGroundZ = 0

// ── 下拉框 ────────────────────────────────────────────────────
const roadLoading       = ref(false)
const selectedRoadType  = ref(null)
const selectedRoad      = ref(null)
const selectedProcess   = ref(null)
const selectedIndicator = ref(null)

// 风机基础状态
const foundationLoading = ref(false)
const foundationDetailData = ref(null)

// 道路详情原始数据（来自 getRoadDetail 接口）
const roadDetailData = ref(null)

// ── 数据条：当前工序 / 上一工序 ────────────────────────────────
const roadProcessViewMode = ref('current')
const roadSavedCurrentProcess = ref(null)
const foundationProcessViewMode = ref('current')
const foundationSavedCurrentProcess = ref(null)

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

// ── 纵断高程 ──────────────────────────────────────────────────
let _longitudinalHandle         = null
let _longitudinalClickHandler   = null
let _longitudinalDownHandler    = null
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

// ── 风机基础（本地模拟数据）────────────────────────────────────
const foundationPath = ref(null)
const foundationProcess = ref(null)
const foundationIndicator = ref(null)
const foundationData = ref(null)
const foundationPathOptions = [{ label: 'P01', value: 'P01' }]
const foundationProcessOptions = [{ label: '土石方', value: 'earthwork' }]
const foundationIndicatorOptions = [
  { label: '土石方', value: 'earthwork' },
  { label: '尺寸', value: 'dimension' },
  { label: '厚度', value: 'thickness' },
  { label: '钢筋捆绑', value: 'rebar' },
]
let foundationDimensionObjects = []
let foundationRebarObjects = []
let _rebarClickHandler = null
let _rebarDownHandler = null
let _rebarDownX = 0
let _rebarDownY = 0

// ─────────────────────────────────────────────────────────────
// 计算属性
// ─────────────────────────────────────────────────────────────

// ① 道路类型选项
const roadTypeOptions = computed(() => {
  return (roadDetailData.value?.roadTypes ?? []).map(t => ({
    label: t.roadTypeDesc,
    value: t.roadType,
  }))
})

// ② 路段名称选项（当前类型下）
const roadOptions = computed(() => {
  if (!selectedRoadType.value || !roadDetailData.value) return []
  const type = roadDetailData.value.roadTypes?.find(t => t.roadType === selectedRoadType.value)
  return (type?.roadNameList ?? []).map(name => ({ label: name, value: name }))
})

// ③ 施工工序选项（当前类型下）
const processOptions = computed(() => {
  if (!selectedRoadType.value || !roadDetailData.value) return []
  const type = roadDetailData.value.roadTypes?.find(t => t.roadType === selectedRoadType.value)
  return (type?.constructionSequence ?? []).map(s => ({
    label: s.step,
    value: s.roadProcessCode,
  }))
})

// ④ 对比指标选项：从聚合数据的 code 列表动态派生，potree 不出现
const indicatorOptions = computed(() => {
  if (!currentGroupedData.value) return []
  return Object.keys(currentGroupedData.value)
    .filter(code => code !== 'potree' && _FD_CODE_TO_OPTION[code])
    .map(code => _FD_CODE_TO_OPTION[code])
})

const selectedIndicatorLabel = computed(() =>
  indicatorOptions.value.find(o => o.value === selectedIndicator.value)?.label ?? ''
)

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
 * @param {'road'|'foundation'} moduleKey - 道路或风机基础
 * @returns {void}
 */
const resetProcessViewMode = (moduleKey) => {
  if (moduleKey === 'foundation') {
    foundationProcessViewMode.value = 'current'
    foundationSavedCurrentProcess.value = null
    return
  }
  roadProcessViewMode.value = 'current'
  roadSavedCurrentProcess.value = null
}

const filteredTasks = computed(() => [])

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
}

// ─────────────────────────────────────────────────────────────
// 下拉框事件
// ─────────────────────────────────────────────────────────────
const onRoadTypeChange = (val) => {
  selectedRoad.value      = null
  selectedProcess.value   = null
  selectedIndicator.value = null
  resetProcessViewMode('road')

  // 切换道路类型视为切换道路：移除点云，等待重新选择工序后再加载
  onRoadSwitchCleanup()
}

const onRoadChange = (val) => {
  selectedProcess.value   = null
  selectedIndicator.value = null
  resetProcessViewMode('road')

  // 切换路段：移除点云；若之后选回同一条道路，可恢复视角
  onRoadSwitchCleanup()
}

/**
 * 手选施工工序：复位数据条后再加载。
 *
 * @param {string|null} val - 施工工序 code
 * @returns {Promise<void>}
 */
const onProcessChange = async (val) => {
  resetProcessViewMode('road')
  await applyRoadProcess(val)
}

/**
 * 请求道路工序数据并铺图层；下拉与数据条共用，不改 getRoadData 参数。
 *
 * @param {string|null} val - 施工工序 code
 * @returns {Promise<void>}
 */
const applyRoadProcess = async (val) => {
  selectedIndicator.value = null
  clearAllLayers()

  if (!val) {
    unloadPointCloud()
    ROAD_DATA = {}
    currentGroupedData.value = null
    return
  }

  // 同一条道路 → 保留切换时保存的视角（loadPointCloud 内部会 restore）
  // 不同道路   → 丢弃旧视角，加载后走道路首次默认视角
  const roadKey  = getCurrentRoadKey()
  const sameRoad = !!roadKey && roadKey === _lastCloudRoadKey
  if (!sameRoad) {
    _savedCameraState = null
  }

  try {
    const res = await api.getRoadData({
      projectId:           route.query.projectId,
      roadType:            selectedRoadType.value,
      roadSectionName:     selectedRoad.value,
      processCode:         val,
      previousProcessFlag: true,
    })

    const { grouped, potreeUrl } = _parseApiData(res)
    currentGroupedData.value = grouped
    ROAD_DATA = _buildRoadData(grouped)

    if (potreeUrl) {
      loadPointCloud(potreeUrl, () => {
        _lastCloudRoadKey = roadKey
      })
    } else {
      unloadPointCloud()
    }
  } catch (err) {
    ElMessage.error('获取工序数据失败')
    console.error('[applyRoadProcess]', err)
    ROAD_DATA = {}
    currentGroupedData.value = null
  }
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
    loadWidthLines(ROAD_DATA.width?.geojson)

  } else if (val === 'road_thickness') {
    loadThicknessSpheres(ROAD_DATA.thickness?.geojson)

  } else if (val === 'longitudinal_elevation') {
    const geoData = ROAD_DATA.longitudinal_elevation
    if (!geoData) return
    loadLongitudinalElevation(geoData.geojson)
    longitudinalLegendVisible.value = true
    const _stat = geoData.comparisonIndicators?.[0] ?? null
    longitudinalStat.value = _stat
    // 从 feature 坐标实时计算最大/最小偏差（单位 mm）
    if (_stat) {
      const deviations = (geoData.geojson.features ?? [])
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
    const geoData = ROAD_DATA.center_offset
    if (!geoData) return
    loadCenterLines(geoData.geojson)
    centerLegendVisible.value = true
    centerOffsetStat.value = geoData.geojson.features[0]?.properties ?? null

  } else if (val === 'path_offset') {
    const geoData = ROAD_DATA.path_offset
    if (!geoData) return
    loadPathOffsetMeshes(geoData.geojson)
    pathOffsetLegendVisible.value = true
    pathOffsetStat.value = geoData.comparisonIndicators?.[0] ?? null

  } else if (val === 'earthwork') {
    const earthData = _buildEarthworkData(currentGroupedData.value)
    tiffArr.value      = earthData
    panelVisible.value = true
    if (earthData?.cutFillZones?.length) loadEarthworkMeshes(earthData.cutFillZones)
  }
}

const onFoundationPathChange = (val) => {
  foundationProcess.value = null
  foundationIndicator.value = null
  foundationData.value = null
  resetProcessViewMode('foundation')
  ROAD_DATA = {}
  clearAllLayers()
  unloadPointCloud()
}

/**
 * 手选风机基础工序：复位数据条后再加载。
 *
 * @param {string|null} val - 施工工序 code
 * @returns {Promise<void>}
 */
const onFoundationProcessChange = async (val) => {
  resetProcessViewMode('foundation')
  await applyFoundationProcess(val)
}

/**
 * 加载风机基础工序数据与点云；下拉与数据条共用。
 *
 * @param {string|null} val - 施工工序 code
 * @returns {Promise<void>}
 */
const applyFoundationProcess = async (val) => {
  foundationIndicator.value = null
  clearAllLayers()
  unloadPointCloud()
  if (!val || !foundationPath.value) return
  ROAD_DATA = {}
  const foundationResponse = {
    ...foundationMockResponse,
    data: {
      ...foundationMockResponse?.data,
      fd_param: [
        ...(foundationMockResponse?.data?.fd_param ?? [])
          .filter(item => !['potree', 'rebar'].includes(item?.code)),
        ...(foundationRebarMockResponse?.data?.fd_param ?? []),
      ],
    },
  }
  foundationData.value = _buildFoundationData(foundationResponse)
  ROAD_DATA.thickness = _buildFoundationThicknessData(foundationThicknessMockResponse)
  loadPointCloud(
    toPotreeMetadataUrl(foundationData.value.potree) ?? FOUNDATION_POINT_CLOUD_URL,
  )
}

const roadSelection = computed(() => ({
  processRef: selectedProcess,
  processOptions,
  applyProcess: applyRoadProcess,
  processViewModeRef: roadProcessViewMode,
  savedProcessRef: roadSavedCurrentProcess,
  processSequence: processOptions.value.map((item) => item.value),
}))

const foundationSelection = computed(() => ({
  processRef: foundationProcess,
  processOptions: foundationProcessOptions,
  applyProcess: applyFoundationProcess,
  processViewModeRef: foundationProcessViewMode,
  savedProcessRef: foundationSavedCurrentProcess,
  processSequence: foundationProcessOptions.map((item) => item.value),
}))

const currentModuleSelection = computed(() => {
  if (currentPageType.value === 'road') return roadSelection.value
  if (currentPageType.value === 'foundation') return foundationSelection.value
  return null
})

const processViewTabsVisible = computed(() =>
  isProcessViewTabsVisible(currentModuleSelection.value),
)
const processViewMode = computed(() =>
  currentModuleSelection.value?.processViewModeRef?.value ?? 'current',
)
const previousProcessDisabled = computed(() =>
  !getPreviousProcessValue(currentModuleSelection.value),
)

/**
 * 数据条切换当前 / 上一工序。
 *
 * @param {string} mode - current | previous
 * @returns {Promise<void>}
 */
const onProcessViewTabChange = async (mode) => {
  await applyProcessViewTab(currentModuleSelection.value, mode)
}

// 根据当前对比指标切换对应点云；同一地址不重复加载
const ensureFoundationPointCloud = (url, onReady) => {
  if (!viewer || !url) return
  const token = ++foundationCloudSwitchToken
  if (currentPointCloud && currentPointCloudUrl === url) {
    onReady?.()
    return
  }
  loadPointCloud(url, () => {
    if (token !== foundationCloudSwitchToken) return
    onReady?.()
  })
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

const onFoundationIndicatorChange = (val) => {
  clearAllLayers()
  if (!val || !foundationData.value) return
  if (val === 'earthwork') {
    const entry = foundationData.value.earthwork
    if (!entry) return
    const earthData = {
      cutFillZones: (entry.geometry ?? []).map(item => ({
        ...item.properties,
        geometry: { type: 'Polygon', coordinates: item.coordinates },
      })),
      volumeSummary: entry.volumeSummary,
      comparisonIndicators: entry.comparisonIndicators ? [entry.comparisonIndicators] : [],
    }
    tiffArr.value = earthData
    panelVisible.value = true
    ensureFoundationPointCloud(FOUNDATION_POINT_CLOUD_URL, () => {
      loadEarthworkMeshes(earthData.cutFillZones)
    })
    return
  }
  if (val === 'dimension') {
    const entry = foundationData.value.dimension
    if (!entry) return
    ensureFoundationPointCloud(FOUNDATION_POINT_CLOUD_URL, () => {
      foundationDimensionObjects = buildFoundationDimensionMeshes(entry.geometry, viewer, {
      onFeatureClick: (feature, screenX, screenY) => {
        const byType = Object.fromEntries((entry.geometry ?? []).map(item => [item.properties?.featureType, item]))
        const make = type => {
          const p = byType[type]?.properties ?? {}
          const scan = Number(p.measurement)
          const design = Number(p.designValue)
          return {
            scan: Number.isFinite(scan) ? scan : '-',
            design: Number.isFinite(design) ? design : '-',
            deviation: Number.isFinite(Number(p.deviationValue)) ? p.deviationValue : '-',
            tolerance: p.lowerToleranceValue != null && p.upperToleranceValue != null
              ? `${p.lowerToleranceValue} ~ ${p.upperToleranceValue}${p.unit ?? ''}`
              : '设计值±2%',
            status: p.surveypointStatus ?? '-',
            pass: p.surveypointStatus === '合格' || p.surveypointStatus === '通过',
          }
        }
        measurePopup.value = {
          visible: true, x: screenX, y: screenY,
          indicator: 'foundation_dimension',
          stats: null,
          feature: { dimension: { radius: make('radiusLine'), height: make('heightLine') } },
        }
      },
      })
    })
  }
  if (val === 'thickness') {
    const geoData = ROAD_DATA.thickness
    if (!geoData) return
    ensureFoundationPointCloud(FOUNDATION_THICKNESS_POINT_CLOUD_URL, () => {
      loadThicknessSpheres(geoData.geojson)
    })
    return
  }
  if (val === 'rebar') {
    const entry = foundationData.value.rebar
    if (!entry?.geometry?.length) return

    const rebarPointCloudUrl =
      toPotreeMetadataUrl(foundationData.value.potree) ?? FOUNDATION_POINT_CLOUD_URL

    ensureFoundationPointCloud(rebarPointCloudUrl, () => {
      loadFoundationRebarLines(entry)
    })
  }
}

// ─────────────────────────────────────────────────────────────
// 数据获取（挂载时：道路详情，驱动前两个下拉框）
// ─────────────────────────────────────────────────────────────
const getMountedData = async () => {
  roadLoading.value = true
  try {
    const res = await projectApi.getRoadDetail(route.query.projectId)
    console.log(res,"resresres")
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

// 页面类型 / 项目切换时统一清场，避免道路和风机基础的点云、弹窗互相残留
const resetSceneForNavigation = () => {
  clearAllLayers()
  panelVisible.value = false
  panelLoading.value = false
  selectedRoadType.value = null
  selectedRoad.value = null
  selectedProcess.value = null
  selectedIndicator.value = null
  foundationPath.value = null
  foundationProcess.value = null
  foundationIndicator.value = null
  foundationData.value = null
  resetProcessViewMode('road')
  resetProcessViewMode('foundation')
  activeCustomTab.value = ''
  customLoading.value = false

  // 清空视角标识，避免跨页面 / 跨项目误恢复
  _lastCloudRoadKey = null
  _savedCameraState = null

  // 两类点云都清理，防止组件复用时只清掉当前模式
  if (currentPointCloud) unloadPointCloud()
  _unloadCustomClouds()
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
  pathOffsetLegendVisible.value = false
  pathOffsetStat.value          = null
  closeMeasurePopup()
}

// ─────────────────────────────────────────────────────────────
// 土石方面（Overlay Canvas）：加载与清理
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
  earthworkMeshObjects  = []
  stopZoneTagTracking()
  _zoneTagCenter        = null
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
  _centerLineObjects        = []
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
  _longitudinalHandle             = null
  longitudinalLegendVisible.value = false
  longitudinalStat.value          = null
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
const loadPointCloud = (url, onReady) => {
  if (!viewer || !url) return

  const isSwitch = !!currentPointCloud
  if (isSwitch) saveCameraState()
  if (currentPointCloud) unloadPointCloud()

  Potree.loadPointCloud(url, pointCloudName.value, async e => {
    currentPointCloud = e.pointcloud
    currentPointCloudUrl = url
    viewer.scene.addPointCloud(currentPointCloud)
    const mat = currentPointCloud.material
    mat.size = 1
    mat.pointSizeType = Potree.PointSizeType.ADAPTIVE

    if (_savedCameraState) {
      restoreCameraState()
    } else if (currentPageType.value === 'road') {
      requestAnimationFrame(() => {
        if (viewer) fitPointCloudNorth45(viewer)
      })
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
  currentPointCloudUrl = null
}

// ─────────────────────────────────────────────────────────────
// 非道路模式：Tab 状态与点云加载（由 PAGE_TYPE_CONFIG 统一驱动）
// ─────────────────────────────────────────────────────────────
const activeCustomTab = ref('')     // 当前激活的 tab key
const customLoading   = ref(false)

// 已加载的点云记录，便于精确卸载
let _customPCs = []   // { key: string, pc: PointCloud }

/**
 * 卸载全部非道路模式点云（不调用 clearAllLayers，不影响道路图层）
 */
const _unloadCustomClouds = () => {
  if (!viewer) return
  for (const { pc } of _customPCs) {
    if (pc.material) pc.material.dispose()
    viewer.scene.scenePointCloud.remove(pc)
    const idx = viewer.scene.pointclouds.indexOf(pc)
    if (idx !== -1) viewer.scene.pointclouds.splice(idx, 1)
  }
  _customPCs = []
  flushBinCache()
  if (viewer) viewer.setPointBudget(POINT_BUDGET)
}

/**
 * 加载单个点云（固定像素尺寸，无大方块）
 * @param {string}  url - cloud.js 地址
 * @param {string}  key - 追踪用 key
 * @param {boolean} fit - 是否执行 fitToScreen
 */
const _loadOneCustomCloud = (url, key, fit = false) => {
  return new Promise((resolve) => {
    Potree.loadPointCloud(url, `custom_${key}_${Date.now()}`, e => {
      if (!viewer) { resolve(); return }
      const pc  = e.pointcloud
      const mat = pc.material
      // ── 固定像素大小，禁用自适应大方块 ──
      mat.size          = 1                           // 每点 1 像素
      mat.pointSizeType = Potree.PointSizeType.FIXED  // 固定尺寸，不随视距放大
      viewer.scene.addPointCloud(pc)
      _customPCs.push({ key, pc })
      if (fit) viewer.fitToScreen()
      resolve(pc)
    })
  })
}

/**
 * 切换 Tab：卸载旧点云 → 按配置加载新点云
 * urls 一项 → 单云；多项 → 并行加载（首项 fit，其余静默追加）
 */
const switchCustomTab = async (tabKey) => {
  if (!viewer || customLoading.value) return
  const config = currentConfig.value
  if (!config) return
  const tabCfg = config.tabs.find(t => t.key === tabKey)
  if (!tabCfg) return

  activeCustomTab.value = tabKey
  customLoading.value   = true
  _unloadCustomClouds()

  // 多点云时按数量平分 budget，保底 200K
  const budget = Math.max(Math.floor(POINT_BUDGET / tabCfg.urls.length), 200_000)
  viewer.setPointBudget(budget)

  try {
    await Promise.all(
      tabCfg.urls.map((url, idx) => _loadOneCustomCloud(url, `${tabKey}_${idx}`, idx === 0))
    )
  } catch (err) {
    console.error('[switchCustomTab]', err)
    ElMessage.error('点云加载失败')
  } finally {
    customLoading.value = false
    startLruCleanup()
  }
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

  if (isFoundationMode.value) {
    await getFoundationMountedData()
    // 风机基础必须由用户选择工序后才加载点云
    foundationPath.value = null
    foundationProcess.value = null
    foundationIndicator.value = null
  } else if (isCustomMode.value && currentConfig.value) {
    // 非道路模式：按配置加载默认 Tab
    await switchCustomTab(currentConfig.value.defaultTab)
  } else {
    // 道路模式：拉取路段详情驱动下拉框
    await getMountedData()
  }
})

watch(
  () => [route.fullPath, currentPageType.value],
  async () => {
    if (!viewer) return
    resetSceneForNavigation()

    if (isFoundationMode.value) {
      // 风机基础只显示下拉框，不在页面跳转时自动加载点云
      await getFoundationMountedData()
      return
    }
    if (isCustomMode.value && currentConfig.value) {
      await switchCustomTab(currentConfig.value.defaultTab)
    } else {
      await getMountedData()
    }
  },
  { flush: 'post' },
)

onUnmounted(() => {
  clearAllLayers()
  stopZoneTagTracking()
  stopMeasurePopupTracking()
  stopLruCleanup()

  if (isFoundationMode.value) {
    unloadPointCloud()
  } else if (isCustomMode.value) {
    _unloadCustomClouds()
  } else if (currentPointCloud) {
    unloadPointCloud()
  }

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
  background-color: transparent !important;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
}

/* ── 顶部下拉框栏 ────────────────────────────────────────── */
.select-btn {
  position: absolute;
  top: 75px;
  z-index: 2500;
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
  box-sizing: border-box;
}
.back-project-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 42px;
  padding: 0 16px 0 8px;
  border: 1px solid rgba(255, 255, 255, 0.72);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.92);
  color: #1d3d6e;
  font-size: 14px;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  flex-shrink: 0;
  box-shadow: 0 1px 2px rgba(16, 40, 80, 0.08);
  transition: color 0.18s ease, background 0.18s ease, box-shadow 0.18s ease;
}
.back-project-btn:hover {
  background: #fff;
  color: #266fff;
  box-shadow: 0 4px 12px rgba(38, 111, 255, 0.18);
}
.back-project-btn:active {
  transform: translateY(1px);
}
.back-project-btn__mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  background: rgba(38, 111, 255, 0.12);
  color: #266fff;
}
.select-icon  { width: 20px; height: 20px; object-fit: contain; flex-shrink: 0; }
.select-label { font-size: 14px; color: #333; white-space: nowrap; flex-shrink: 0; }
.select-control { flex: 1; }
.select-btn :deep(.el-select)         { width: 100%; }
.select-btn :deep(.el-input__wrapper) { background: transparent; border: none; box-shadow: none; }
.select-btn :deep(.el-input__inner)   { color: #333; }
.select-btn :deep(.el-input__inner::placeholder) { color: #999; }
.select-btn :deep(.el-select__caret) { color: #666; }

/* ── 非道路模式 Tab 栏（嵌在筛选条内）── */
.custom-tab-bar {
  display: flex;
  align-items: center;
  gap: 0;
  background: rgba(255, 255, 255, 0.85);
  border-radius: 8px;
  padding: 4px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  backdrop-filter: blur(6px);
}

.custom-tab {
  padding: 6px 20px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: #555;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.18s, color 0.18s;
  white-space: nowrap;
  line-height: 1.5;
}
.custom-tab:hover {
  background: rgba(38, 111, 255, 0.10);
  color: #266fff;
}
.custom-tab--active {
  background: rgba(38, 111, 255, 0.18);
  color: #266fff;
  font-weight: 600;
}

/* ── 点云加载提示 ─────────────────────────────────────────── */
.custom-loading {
  position: absolute;
  top: 120px;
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
  border-bottom: 1px solid rgba(255, 255, 255, 0.15);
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
  border: 1px solid rgba(255, 255, 255, 0.25);
}
.legend-stat {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.15);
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
.stat-label { color: rgba(255, 255, 255, 0.55); }
.stat-val   { font-weight: 500; color: #fff; }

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
.view-btn:hover       { background: rgba(38, 111, 255, 0.12); color: #266fff; }
.view-btn--active     { background: rgba(38, 111, 255, 0.18); color: #266fff; font-weight: 600; }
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
.view-btn__eye:hover { opacity: 0.65; }
</style>

<style>
/* 工序 / 对比指标下拉挂到 body，需高于土石方等数据卡片 */
.select-btn-popper {
  z-index: 3100 !important;
}
</style>