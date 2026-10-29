/**
 * 点云页模块编排：名称 / 工序拉取、默认选中、工序成果加载。
 */

import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import * as api from '@/api/modules/pointcloud'
import * as projectApi from '@/api/modules/project'
import {
  applyDefaultPathProcess,
  applyDefaultProcessOnPathChange,
  applyDefaultIndicator,
  applyProcessViewTab,
  buildTaskEntityOptions,
  buildTaskProcessOptions,
  getPreviousProcessValue,
  getSelectOptionLabel,
  hasSelectValue,
} from '@/utils/potreeDefaultSelection.js'
import { getLiftingProcessData } from './liftingMockData.js'
import { getBoosterProcessData } from './boosterMockData.js'
import {
  EMPTY_CLOUD_HINT,
  FOUNDATION_POINT_CLOUD_URL,
  buildFoundationData,
  buildIndicatorOptions,
  buildRoadData,
  parseApiData,
} from './processData.js'
import {
  computeFeatureCenter,
  getActiveCamera,
  project,
} from './overlayInteraction.js'

const SURVEY_PANEL_INDICATORS = new Set([
  'road_width',
  'road_thickness',
  'longitudinal_elevation',
])

const _toMetadataUrl = (file) => {
  if (!file) return null
  const base = String(file).replace(/\/+$/, '')
  return base.endsWith('/metadata.json') ? base : `${base}/metadata.json`
}

/**
 * 钢筋层 → metadata URL 组。
 *
 * @param {object|null|undefined} potreeEntry - foundationData.potree
 * @param {'top'|'bottom'|'all'} layer
 * @returns {string[]}
 */
const getRebarPointCloudUrls = (potreeEntry, layer = 'top') => {
  const files = potreeEntry?.output_files
  if (Array.isArray(files) && files.length) {
    const indexes = layer === 'all' ? [0, 1] : [layer === 'bottom' ? 1 : 0]
    return indexes
      .map((i) => files[i] ?? files[0])
      .filter(Boolean)
      .map(_toMetadataUrl)
      .filter(Boolean)
  }
  return []
}

function buildRoadTypeMap(roadDetail) {
  const map = new Map()
  for (const type of roadDetail?.roadTypes ?? []) {
    for (const name of type.roadNameList ?? []) {
      if (name && !map.has(name)) map.set(name, type.roadType)
    }
  }
  return map
}

export function useModuleProcess(options) {
  const { currentPageType, route, viewerApi, layersApi, popupApi } = options

  const selectedEntity = ref(null)
  const selectedProcess = ref(null)
  const selectedIndicator = ref(null)
  const processViewMode = ref('current')
  const savedCurrentProcess = ref(null)
  const existTaskData = ref(null)
  const roadTypeMap = ref(new Map())
  const foundationData = ref(null)
  const currentGroupedData = ref(null)
  const foundationRebarLayer = ref('top')

  let roadData = {}
  let moduleEnterSeq = 0
  let processLoadSeq = 0

  const getRoadData = () => roadData
  const getEntityDisplayName = () =>
    getSelectOptionLabel(entityOptions, selectedEntity.value)

  const getCurrentEntityKey = () => {
    if (!selectedEntity.value) return null
    return `${currentPageType.value}::${selectedEntity.value}`
  }

  const getFallbackPotreeUrl = () => {
    if (currentPageType.value === 'road') return null
    return FOUNDATION_POINT_CLOUD_URL
  }

  const getRoadRequestParams = () => {
    const roadName = selectedEntity.value ?? null
    const queryRoadType = route.query.roadName === roadName
      ? route.query.roadType
      : null
    return {
      roadType: roadTypeMap.value.get(roadName) ?? queryRoadType ?? null,
      roadSectionName: roadName,
    }
  }

  const entityOptions = computed(() =>
    buildTaskEntityOptions(existTaskData.value, currentPageType.value),
  )

  const processOptions = computed(() => {
    if (!selectedEntity.value) return []
    return buildTaskProcessOptions(
      existTaskData.value,
      currentPageType.value,
      selectedEntity.value,
    )
  })

  const indicatorOptions = computed(() =>
    buildIndicatorOptions(currentGroupedData.value),
  )

  const surveyPanelVisible = computed(() =>
    !!selectedIndicator.value
    && SURVEY_PANEL_INDICATORS.has(selectedIndicator.value),
  )

  const surveyPanelIndicator = computed(() => selectedIndicator.value ?? '')

  const surveyDataMap = {
    road_width: () => roadData.width,
    road_thickness: () => roadData.thickness,
    longitudinal_elevation: () => roadData.longitudinal_elevation,
  }

  const surveyPanelComparisonIndicator = computed(() => {
    const getter = surveyDataMap[selectedIndicator.value]
    return getter?.()?.comparisonIndicators?.[0] ?? null
  })

  const surveyPanelFeatures = computed(() => {
    const getter = surveyDataMap[selectedIndicator.value]
    return getter?.()?.geojson?.features ?? []
  })

  // ── 钢筋层切换 ────────────────────────────────────────
  /**
   * 钢筋层是否可见：仅风机基础 + 指标选项含 rebar。
   *
   * 用指标判断而不是工序 code，避免工序 code 为数字时永远 false。
   *
   * @returns {boolean}
   */
  const rebarLayerVisible = computed(() => {
    if (currentPageType.value !== 'foundation') return false
    return indicatorOptions.value.some((o) => o.value === 'rebar')
  })

  const onRebarLayerChange = async (layer) => {
    if (!rebarLayerVisible.value) return
    if (!layer || layer === foundationRebarLayer.value) return
    foundationRebarLayer.value = layer
    await layersApi.setFoundationRebarLayer?.(layer)
  }

  const resetProcessViewToCurrent = () => {
    processViewMode.value = 'current'
    savedCurrentProcess.value = null
  }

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
   * 写入解析结果并加载点云。
   *
   * 关键：钢筋数据存在时优先按层加载 top 点云，不再走兜底。
   *
   * @param {object} grouped - 按 code 聚合的指标
   * @param {string|null} potreeUrl - parseApiData 出的单 URL
   */
  const applyParsedProcessData = (grouped, potreeUrl) => {
    currentGroupedData.value = grouped
    roadData = buildRoadData(grouped)
    foundationData.value = buildFoundationData(grouped)

    if (
      currentPageType.value === 'foundation'
      && foundationData.value?.rebar
      && foundationData.value?.potree
    ) {
      const urls = getRebarPointCloudUrls(foundationData.value.potree, 'top')
      if (urls.length) {
        viewerApi.cloudEmptyHint.value = ''
        viewerApi.loadPointCloudGroup(urls, () => {
          viewerApi.setLastCloudRoadKey(getCurrentEntityKey())
        })
        return
      }
      console.warn(
        '[applyParsedProcessData] rebar 存在但 potree.output_files 为空',
        foundationData.value.potree,
      )
    }

    const url = potreeUrl || getFallbackPotreeUrl()
    if (url) {
      viewerApi.cloudEmptyHint.value = ''
      viewerApi.loadPointCloud(url, () => {
        viewerApi.setLastCloudRoadKey(getCurrentEntityKey())
      })
      return
    }
    viewerApi.unloadPointCloud()
    viewerApi.cloudEmptyHint.value = EMPTY_CLOUD_HINT
  }

  const loadProcessData = async (seq, processCode) => {
    const res = await fetchModuleProcessData(processCode)
    if (seq !== processLoadSeq) return
    const { grouped, potreeUrl } = parseApiData(res)
    applyParsedProcessData(grouped, potreeUrl)
    applyDefaultIndicator(moduleSelection.value)
  }

  const handleProcessLoadError = (seq, entityKey, err) => {
    if (seq !== processLoadSeq) return
    ElMessage.error('获取工序数据失败')
    console.error('[applyModuleProcess]', err)
    roadData = {}
    currentGroupedData.value = null
    const fallback = getFallbackPotreeUrl()
    if (fallback) {
      viewerApi.loadPointCloud(fallback, () => {
        viewerApi.setLastCloudRoadKey(entityKey)
      })
      return
    }
    viewerApi.cloudEmptyHint.value = EMPTY_CLOUD_HINT
  }

  const resetCloudIfEntityChanged = (entityKey) => {
    if (entityKey && entityKey === viewerApi.getLastCloudRoadKey()) return
    viewerApi.clearSavedCamera()
    if (viewerApi.hasPointCloud()) viewerApi.unloadPointCloud()
  }

  const applyModuleProcess = async (processCode) => {
    const seq = ++processLoadSeq
    selectedIndicator.value = null
    foundationRebarLayer.value = 'top'
    layersApi.clearAllLayers()
    popupApi.close()
    viewerApi.cloudEmptyHint.value = ''
    if (!hasSelectValue(processCode) || !selectedEntity.value) {
      viewerApi.unloadPointCloud()
      roadData = {}
      currentGroupedData.value = null
      return
    }
    const entityKey = getCurrentEntityKey()
    resetCloudIfEntityChanged(entityKey)
    try {
      await loadProcessData(seq, processCode)
    } catch (err) {
      handleProcessLoadError(seq, entityKey, err)
    }
  }

  const findQueryEntityOption = (options) => {
    const { roadName, targetName } = route.query
    const name = currentPageType.value === 'road' ? roadName : targetName
    if (!name) return null
    return options.find((item) => item.value === name) ?? null
  }

  const resetCamera = () => viewerApi.clearSavedCamera()

  const onClearPath = () => {
    viewerApi.unloadPointCloud()
    currentGroupedData.value = null
    roadData = {}
    viewerApi.cloudEmptyHint.value = ''
  }

  const moduleSelection = computed(() => ({
    pathRef: selectedEntity,
    findPreferredPath: findQueryEntityOption,
    processRef: selectedProcess,
    indicatorRef: selectedIndicator,
    pathOptions: entityOptions,
    processOptions,
    indicatorOptions,
    applyProcess: applyModuleProcess,
    applyIndicator: layersApi.applyIndicatorLayers,
    processViewModeRef: processViewMode,
    savedProcessRef: savedCurrentProcess,
    resetCamera,
    onClearPath,
  }))

  const previousProcessDisabled = computed(() =>
    !getPreviousProcessValue(moduleSelection.value),
  )

  const onEntityChange = async (val) => {
    selectedEntity.value = val
    await applyDefaultProcessOnPathChange(moduleSelection.value, val)
  }

  const onProcessChange = async (val) => {
    resetProcessViewToCurrent()
    selectedProcess.value = val
    await applyModuleProcess(val)
  }

  const onIndicatorChange = (val) => {
    selectedIndicator.value = val
    layersApi.applyIndicatorLayers(val)
  }

  const onProcessViewTabChange = async (mode) => {
    if (mode === 'analysis') return
    await applyProcessViewTab(moduleSelection.value, mode)
  }

  const loadExistTaskData = async () => {
    try {
      const res = await projectApi.getExistTaskData(route.query.projectId)
      if (res?.code !== 200) throw new Error(res?.msg || '获取施工任务失败')
      existTaskData.value = res.data ?? null
    } catch (err) {
      console.error('[loadExistTaskData]', err)
      existTaskData.value = null
      ElMessage.error('获取名称与工序失败')
    }
  }

  const loadRoadTypeMap = async () => {
    try {
      const res = await projectApi.getRoadDetail(route.query.projectId)
      roadTypeMap.value = buildRoadTypeMap(res?.data)
    } catch (err) {
      console.error('[loadRoadTypeMap]', err)
      roadTypeMap.value = new Map()
    }
  }

  const loadModuleMeta = async () => {
    const tasks = [loadExistTaskData()]
    if (currentPageType.value === 'road') tasks.push(loadRoadTypeMap())
    await Promise.all(tasks)
  }

  const resetSceneForNavigation = () => {
    processLoadSeq += 1
    layersApi.clearAllLayers()
    popupApi.close()
    selectedEntity.value = null
    selectedProcess.value = null
    selectedIndicator.value = null
    foundationData.value = null
    currentGroupedData.value = null
    foundationRebarLayer.value = 'top'
    roadData = {}
    resetProcessViewToCurrent()
    viewerApi.cloudLoading.value = false
    viewerApi.cloudEmptyHint.value = ''
    viewerApi.clearLastCloudRoadKey()
    viewerApi.clearSavedCamera()
    if (viewerApi.hasPointCloud()) viewerApi.unloadPointCloud()
  }

  const enterCurrentModule = async () => {
    const seq = ++moduleEnterSeq
    resetSceneForNavigation()
    await loadModuleMeta()
    if (seq !== moduleEnterSeq) return
    await applyDefaultPathProcess(moduleSelection.value)
    if (seq === moduleEnterSeq && !entityOptions.value.length) {
      viewerApi.cloudEmptyHint.value = '暂无施工数据'
    }
  }

  const onSurveyRowClick = (feature) => {
    if (!feature) {
      popupApi.close()
      return
    }
    const viewer = viewerApi.getViewer()
    const geom = feature.geometry
    if (!viewer || (geom?.type !== 'Point' && geom?.type !== 'LineString')) {
      return
    }
    const v3 = computeFeatureCenter(feature)
    if (!v3) return
    const cam = getActiveCamera(viewer)
    if (!cam) return
    const rect = viewer.renderer.domElement.getBoundingClientRect()
    const proj = project(v3, cam, rect.width, rect.height)
    if (proj.behind) return
    const ind = selectedIndicator.value
    popupApi.measurePopup.value = {
      visible: true,
      x: rect.left + proj.x,
      y: rect.top + proj.y,
      indicator: ind,
      stats: surveyDataMap[ind]?.()?.comparisonIndicators?.[0] ?? null,
      feature,
    }
    popupApi.startTracking(v3)
  }

  return {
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
    currentGroupedData,
    foundationData,
    getRoadData,
    getEntityDisplayName,
    onSurveyRowClick,
    onEntityChange,
    onProcessChange,
    onIndicatorChange,
    onProcessViewTabChange,
    enterCurrentModule,
    rebarLayerVisible,
    rebarLayerValue: foundationRebarLayer,
    onRebarLayerChange,
  }
}