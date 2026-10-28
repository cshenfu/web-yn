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

/**
 * 由道路设计数据生成「路段名 → roadType」映射。
 *
 * @param {object|null|undefined} roadDetail - getRoadDetail 返回的 data
 * @returns {Map<string, *>} 路段名到道路类型的映射，同名路段取第一个类型
 */
function buildRoadTypeMap(roadDetail) {
  const map = new Map()
  for (const type of roadDetail?.roadTypes ?? []) {
    for (const name of type.roadNameList ?? []) {
      if (name && !map.has(name)) map.set(name, type.roadType)
    }
  }
  return map
}

/**
 * 管理实体 / 工序 / 指标选择与工序数据加载。
 *
 * @param {object} options - 依赖
 * @param {import('vue').ComputedRef<string>} options.currentPageType - 当前模块
 * @param {object} options.route - vue-router route
 * @param {object} options.viewerApi - usePotreeViewer 返回值
 * @param {object} options.layersApi - useIndicatorLayers 返回值
 * @param {object} options.popupApi - 测量弹框 API
 * @returns {object} 工序编排 API
 */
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

  let roadData = {}
  let moduleEnterSeq = 0
  let processLoadSeq = 0

  /**
   * 当前规范化图层数据。
   *
   * @returns {object} ROAD_DATA
   */
  const getRoadData = () => roadData

  /**
   * 当前实体展示名，用于白卡「采样」列。
   *
   * @returns {string} 实体 label
   */
  const getEntityDisplayName = () =>
    getSelectOptionLabel(entityOptions, selectedEntity.value)

  /**
   * 当前实体标识，用于判断是否同一实体从而保留相机。
   *
   * @returns {string|null} 模块::实体值
   */
  const getCurrentEntityKey = () => {
    if (!selectedEntity.value) return null
    return `${currentPageType.value}::${selectedEntity.value}`
  }

  /**
   * 点云兜底地址。道路不兜底。
   *
   * @returns {string|null} metadata.json 地址
   */
  const getFallbackPotreeUrl = () => {
    if (currentPageType.value === 'road') return null
    return FOUNDATION_POINT_CLOUD_URL
  }

  /**
   * 道路请求参数：路段名取当前选中值，roadType 从设计数据映射中查。
   *
   * @returns {{roadType: *, roadSectionName: string|null}} 接口入参
   */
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

  /**
   * 当前模块的实体下拉选项。
   *
   * @returns {Array<{label: string, value: *}>} 实体选项
   */
  const entityOptions = computed(() =>
    buildTaskEntityOptions(existTaskData.value, currentPageType.value),
  )

  /**
   * 当前实体下的工序下拉选项。
   *
   * @returns {Array<{label: string, value: *}>} 工序选项
   */
  const processOptions = computed(() => {
    if (!selectedEntity.value) return []
    return buildTaskProcessOptions(
      existTaskData.value,
      currentPageType.value,
      selectedEntity.value,
    )
  })

  /**
   * 当前工序聚合数据派生的对比指标选项。
   *
   * @returns {Array<{label: string, value: string}>} 指标选项
   */
  const indicatorOptions = computed(() =>
    buildIndicatorOptions(currentGroupedData.value),
  )

  /**
   * 宽度 / 厚度 / 纵断高程时显示采样点列表。
   *
   * @returns {boolean} 是否显示列表
   */
  const surveyPanelVisible = computed(() =>
    !!selectedIndicator.value
    && SURVEY_PANEL_INDICATORS.has(selectedIndicator.value),
  )

  /**
   * 采样点列表当前指标。
   *
   * @returns {string} 指标值
   */
  const surveyPanelIndicator = computed(() => selectedIndicator.value ?? '')

  const surveyDataMap = {
    road_width: () => roadData.width,
    road_thickness: () => roadData.thickness,
    longitudinal_elevation: () => roadData.longitudinal_elevation,
  }

  /**
   * 采样点列表对比指标卡数据。
   *
   * @returns {object|null} 对比指标
   */
  const surveyPanelComparisonIndicator = computed(() => {
    const getter = surveyDataMap[selectedIndicator.value]
    return getter?.()?.comparisonIndicators?.[0] ?? null
  })

  /**
   * 采样点列表 GeoJSON features。
   *
   * @returns {Array} features
   */
  const surveyPanelFeatures = computed(() => {
    const getter = surveyDataMap[selectedIndicator.value]
    return getter?.()?.geojson?.features ?? []
  })

  /**
   * 手选或切模块时，把数据条复位为「当前工序」。
   *
   * @returns {void}
   */
  const resetProcessViewToCurrent = () => {
    processViewMode.value = 'current'
    savedCurrentProcess.value = null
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
    roadData = buildRoadData(grouped)
    foundationData.value = buildFoundationData(grouped)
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

  /**
   * 工序接口成功后写入数据并套用第一指标。
   *
   * @param {number} seq - 本次加载序号
   * @param {string|null} processCode - 工序 code
   * @returns {Promise<void>}
   */
  const loadProcessData = async (seq, processCode) => {
    const res = await fetchModuleProcessData(processCode)
    if (seq !== processLoadSeq) return
    const { grouped, potreeUrl } = parseApiData(res)
    applyParsedProcessData(grouped, potreeUrl)
    applyDefaultIndicator(moduleSelection.value)
  }

  /**
   * 工序接口失败时清空图层数据，非道路模块尝试兜底点云。
   *
   * @param {number} seq - 本次加载序号
   * @param {string|null} entityKey - 实体标识
   * @param {Error} err - 错误
   * @returns {void}
   */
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

  /**
   * 换实体时丢掉相机记忆并卸点云。
   *
   * @param {string|null} entityKey - 当前实体标识
   * @returns {void}
   */
  const resetCloudIfEntityChanged = (entityKey) => {
    if (entityKey && entityKey === viewerApi.getLastCloudRoadKey()) return
    viewerApi.clearSavedCamera()
    if (viewerApi.hasPointCloud()) viewerApi.unloadPointCloud()
  }

  /**
   * 加载当前模块工序数据、点云，并套用第一指标。
   *
   * @param {string|null} processCode - 工序 code
   * @returns {Promise<void>}
   */
  const applyModuleProcess = async (processCode) => {
    const seq = ++processLoadSeq
    selectedIndicator.value = null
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

  /**
   * 按路由预选名称：道路取 roadName，其他模块取 targetName。
   *
   * @param {Array<{value: string}>} options - 名称选项
   * @returns {object|null} 命中的选项，未指定或找不到时为 null
   */
  const findQueryEntityOption = (options) => {
    const { roadName, targetName } = route.query
    const name = currentPageType.value === 'road' ? roadName : targetName
    if (!name) return null
    return options.find((item) => item.value === name) ?? null
  }

  /**
   * 进入模块时丢掉相机记忆。
   *
   * @returns {void}
   */
  const resetCamera = () => viewerApi.clearSavedCamera()

  /**
   * 路径清空时卸点云并丢掉图层数据。
   *
   * @returns {void}
   */
  const onClearPath = () => {
    viewerApi.unloadPointCloud()
    currentGroupedData.value = null
    roadData = {}
    viewerApi.cloudEmptyHint.value = ''
  }

  /**
   * 默认选择工具所需的模块上下文。
   *
   * @returns {object} ModuleSelectionContext
   */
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

  /**
   * 没有上一工序时禁用数据条「上一工序」。
   *
   * @returns {boolean} 禁用时为 true
   */
  const previousProcessDisabled = computed(() =>
    !getPreviousProcessValue(moduleSelection.value),
  )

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
    layersApi.applyIndicatorLayers(val)
  }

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
   * 拉取四个模块已有施工任务的名称与工序。
   *
   * @returns {Promise<void>}
   */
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

  /**
   * 拉取道路设计数据，仅用于道路工序成果接口的 roadType 入参。
   *
   * @returns {Promise<void>}
   */
  const loadRoadTypeMap = async () => {
    try {
      const res = await projectApi.getRoadDetail(route.query.projectId)
      roadTypeMap.value = buildRoadTypeMap(res?.data)
    } catch (err) {
      console.error('[loadRoadTypeMap]', err)
      roadTypeMap.value = new Map()
    }
  }

  /**
   * 拉取当前模块名称 / 工序字典；道路额外拉取路段类型映射。
   *
   * @returns {Promise<void>}
   */
  const loadModuleMeta = async () => {
    const tasks = [loadExistTaskData()]
    if (currentPageType.value === 'road') tasks.push(loadRoadTypeMap())
    await Promise.all(tasks)
  }

  /**
   * 页面类型 / 项目切换时统一清场，避免点云和图层互相残留。
   *
   * @returns {void}
   */
  const resetSceneForNavigation = () => {
    processLoadSeq += 1
    layersApi.clearAllLayers()
    popupApi.close()
    selectedEntity.value = null
    selectedProcess.value = null
    selectedIndicator.value = null
    foundationData.value = null
    currentGroupedData.value = null
    roadData = {}
    resetProcessViewToCurrent()
    viewerApi.cloudLoading.value = false
    viewerApi.cloudEmptyHint.value = ''
    viewerApi.clearLastCloudRoadKey()
    viewerApi.clearSavedCamera()
    if (viewerApi.hasPointCloud()) viewerApi.unloadPointCloud()
  }

  /**
   * 进入模块：清场后选第一实体 / 第一工序 / 第一指标并出点云。
   *
   * @returns {Promise<void>}
   */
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

  /**
   * 点击采样点列表行，打开对应测量弹框并跟踪。
   *
   * @param {object|null} feature - GeoJSON Feature
   * @returns {void}
   */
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
  }
}
