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
      :rebar-layer-visible="rebarLayerVisible"
      :rebar-layer-value="rebarLayerValue"
      @back="backToProject"
      @update:entity-value="onEntityChange"
      @update:process-value="onProcessChange"
      @update:indicator-value="onIndicatorChange"
      @process-view-change="onProcessViewTabChange"
      @update:rebar-layer-value="onRebarLayerChange"
    />

    <div v-if="cloudLoading" class="custom-loading">
      <span>点云加载中…</span>
    </div>
    <div v-else-if="cloudEmptyHint" class="cloud-empty-hint">
      <span>{{ cloudEmptyHint }}</span>
    </div>

    <SurveyPointListPanel
      :visible="surveyPanelVisible"
      :indicator="surveyPanelIndicator"
      :comparison-indicator="surveyPanelComparisonIndicator"
      :features="surveyPanelFeatures"
      @row-click="onSurveyRowClick"
    />

    <!-- 统一采样点弹框（rebar 除外，rebar 走左侧固定面板） -->
    <SurveyMeasurementPopup
      :visible="measurePopup.visible && measurePopup.indicator !== 'rebar'"
      :x="measurePopup.x"
      :y="measurePopup.y"
      :indicator="measurePopup.indicator"
      :stats="measurePopup.stats"
      :feature="measurePopup.feature"
      :placement="measurePopup.placement"
      :sample-name="measurePopup.sampleName"
      :page-type="currentPageType"         
      :process-value="selectedProcess"      
      @close="closeMeasurePopup"
    />

    <!-- 钢筋面板：左侧固定面板 -->
    <RebarPanel
      v-if="rebarPanelVisible"
      :visible="true"
      :x="16"
      :y="145"
      :comparison-indicator="rebarPanelComparisonIndicator"
      @close="closeRebarPanel"
    />

    <!-- 土石方填挖方气泡窗（复用 index2.vue 的 .zone-tag 结构与样式） -->
    <div
      v-if="earthworkZone.visible"
      class="zone-tag"
      :style="{ left: earthworkZone.x + 'px', top: earthworkZone.y + 'px', position: 'fixed' }"
    >
      <div
        class="zone-tag__bar"
        :style="{ background: earthworkZone.type === 'cut' ? '#266FFF' : '#FF4444' }"
      ></div>
      <div class="zone-tag__content">
        <div class="zone-tag__label">{{ earthworkZone.label }}</div>
        <div class="zone-tag__area">{{ earthworkZone.valueText }}</div>
      </div>
    </div>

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
import SurveyPointListPanel from '@/components/survey-point-list-panel/index.vue'
import RebarPanel from '@/components/rebar-panel/index.vue'
import IndicatorLegend from '@/components/indicator-legend/index.vue'
import taikongBg from '@/assets/img/home/taikong.jpeg'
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

const currentPageType = computed(() => {
  const q = String(route.query.pageType ?? route.query.type ?? '')
  return CUSTOM_PAGE_TYPES.has(q) ? q : 'road'
})

const entityTitle = computed(
  () => ENTITY_TITLES[currentPageType.value] ?? '路段名称',
)
const entityPlaceholder = computed(() => `请选择${entityTitle.value}`)

const dataGetters = {
  getRoadData: () => ({}),
  getGroupedData: () => null,
  getFoundationData: () => null,
  getEntityDisplayName: () => '',
  getSelectedIndicator: () => null,
  getRebarLayer: () => 'top',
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
  loadPointCloudGroup: viewerApi.loadPointCloudGroup,
  getRebarLayer: () => dataGetters.getRebarLayer(),
  getSelectedIndicator: () => dataGetters.getSelectedIndicator(),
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
dataGetters.getSelectedIndicator = () => processApi.selectedIndicator.value
dataGetters.getRebarLayer = () => processApi.rebarLayerValue.value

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
  rebarLayerVisible,
  rebarLayerValue,
  onRebarLayerChange,
  rebarPanelVisible,
  rebarPanelComparisonIndicator,
  closeRebarPanel,
  enterCurrentModule,
} = processApi

const { cloudLoading, cloudEmptyHint } = viewerApi
const { measurePopup, close: closeMeasurePopup } = popupApi
const { indicatorLegend, earthworkZone } = layersApi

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

/* ── 土石方气泡窗（原样搬自 index2.vue）────────────── */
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
</style>