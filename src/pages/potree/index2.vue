<template>
  <div
    class="potree_container"
    style="position: absolute; width: 100%; height: 100%; left: 0; top: 0"
  >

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
      :indicator-disabled="!hasSelectValue(selectedProcess) || !indicatorOptions.length"
      :process-view-mode="processViewMode"
      :previous-disabled="previousProcessDisabled"
      @back="backToProject"
      @update:entity-value="onEntityChange"
      @update:process-value="onProcessChange"
      @update:indicator-value="onIndicatorChange"
      @process-view-change="onProcessViewTabChange"
    />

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
import { computed, watch, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ModuleFilterBar from '@/components/module-filter-bar/index.vue'
import SurveyMeasurementPopup from '@/components/survey-measurement-popup/index.vue'
import taikongBg from '@/assets/img/home/taikong.jpeg'
import SurveyPointListPanel from '@/components/survey-point-list-panel/index.vue'
import RebarPanel from '@/components/rebar-panel/index.vue'
import IndicatorLegend from '@/components/indicator-legend/index.vue'
import { hasSelectValue } from '@/utils/potreeDefaultSelection.js'
import { createMeasurePopupTracker } from './overlayInteraction.js'
import { usePotreeViewer } from './usePotreeViewer.js'
import { useIndicatorLayers } from './useIndicatorLayers.js'
import { useModuleProcess } from './useModuleProcess.js'

const route = useRoute()
const router = useRouter()

const CUSTOM_PAGE_TYPES = new Set(['foundation', 'lifting', 'booster'])
const ENTITY_TITLES = {
  road: '路段名称',
  foundation: '风机基础',
  lifting: '吊装平台编号',
  booster: '建筑物名',
}

/**
 * 由路由 query 解析当前可视化模块。
 *
 * @returns {string} road / foundation / lifting / booster
 */
const currentPageType = computed(() => {
  const q = String(route.query.pageType ?? route.query.type ?? '')
  return CUSTOM_PAGE_TYPES.has(q) ? q : 'road'
})

/**
 * 筛选条实体下拉标题。
 *
 * @returns {string} 标题文案
 */
const entityTitle = computed(
  () => ENTITY_TITLES[currentPageType.value] ?? '路段名称',
)

/**
 * 实体下拉占位文案。
 *
 * @returns {string} 占位文案
 */
const entityPlaceholder = computed(() => `请选择${entityTitle.value}`)

const dataGetters = {
  getRoadData: () => ({}),
  getGroupedData: () => null,
  getFoundationData: () => null,
  getEntityDisplayName: () => '',
}

const layersRef = { api: null }

const viewerApi = usePotreeViewer({
  getPageType: () => currentPageType.value,
  getClearLayers: () => layersRef.api?.clearAllLayers,
})

const popupApi = createMeasurePopupTracker(() => viewerApi.getViewer())

const layersApi = useIndicatorLayers({
  getViewer: viewerApi.getViewer,
  getSceneGroundZ: viewerApi.getSceneGroundZ,
  popupApi,
  getRoadData: () => dataGetters.getRoadData(),
  getGroupedData: () => dataGetters.getGroupedData(),
  getFoundationData: () => dataGetters.getFoundationData(),
  getEntityDisplayName: () => dataGetters.getEntityDisplayName(),
})
layersRef.api = layersApi

const processApi = useModuleProcess({
  currentPageType,
  route,
  viewerApi,
  layersApi,
  popupApi,
})

dataGetters.getRoadData = processApi.getRoadData
dataGetters.getGroupedData = () => processApi.currentGroupedData.value
dataGetters.getFoundationData = () => processApi.foundationData.value
dataGetters.getEntityDisplayName = processApi.getEntityDisplayName

const {
  selectedEntity,
  selectedProcess,
  selectedIndicator,
  processViewMode,
  entityOptions,
  processOptions,
  indicatorOptions,
  previousProcessDisabled,
  surveyPanelVisible,
  surveyPanelIndicator,
  surveyPanelComparisonIndicator,
  surveyPanelFeatures,
  onSurveyRowClick,
  onEntityChange,
  onProcessChange,
  onIndicatorChange,
  onProcessViewTabChange,
  enterCurrentModule,
} = processApi

const { cloudLoading, cloudEmptyHint } = viewerApi
const { measurePopup, close: closeMeasurePopup } = popupApi
const { indicatorLegend } = layersApi

/**
 * 返回项目地图，带上当前项目 query。
 *
 * @returns {void}
 */
const backToProject = () => {
  const { projectId, projectName, from } = route.query
  const query = {}
  if (projectId) query.projectId = projectId
  if (projectName) query.projectName = projectName
  if (from) query.from = from
  router.push({ path: '/cesium', query })
}

onMounted(async () => {
  const el = document.getElementById('potree_render_area')
  if (!el) return
  viewerApi.createViewer(el)
  await enterCurrentModule()
})

watch(
  () => [route.fullPath, currentPageType.value],
  async () => {
    if (!viewerApi.getViewer()) return
    await enterCurrentModule()
  },
  { flush: 'post' },
)

onUnmounted(() => {
  layersApi.clearAllLayers()
  popupApi.stopTracking()
  viewerApi.destroy()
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
