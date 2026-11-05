/**
 * 点云页模块编排：名称 / 工序拉取、默认选中、工序成果加载。
 */

import { computed, nextTick, ref } from 'vue'
import { ElMessage } from 'element-plus'
import * as api from '@/api/modules/pointcloud'
import * as projectApi from '@/api/modules/project'
import {
  applyDefaultPathProcess,
  applyDefaultProcessOnPathChange,
  applyDefaultIndicator,
  buildTaskEntityOptions,
  buildTaskProcessOptions,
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
  canSplitCompare,
  getSplitCompareNames,
  getSplitCompareUrls,
  listPotreeMetadataUrls,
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
 * 需要在下拉框中隐藏的实体名称配置。
 * 后续需要隐藏其他模块的数据，直接往对应数组里加字符串即可。
 */
const HIDDEN_ENTITY_CONFIG = {
  road: ['X19'],         // 道路：隐藏 X19
  foundation: [],        // 风机基础：暂无隐藏
  lifting: [],           // 吊装平台：暂无隐藏
  booster: [],           // 升压站：暂无隐藏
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
  const beforeCloudActive = ref(false)
  const afterCloudActive = ref(false)
  const existTaskData = ref(null)
  const filterBarHold = ref(null)
  const roadTypeMap = ref(new Map())
  const foundationData = ref(null)
  const currentGroupedData = ref(null)
  const foundationRebarLayer = ref('top')
  const rebarPanelClosed = ref(false)
  const splitCompareActive = ref(false)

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

    /**
   * 当前模块的实体下拉选项（已根据配置隐藏指定项）。
   *
   * @returns {Array<{label: string, value: *}>} 实体选项
   */
  const entityOptions = computed(() => {
    // 1. 获取原始选项
    const options = buildTaskEntityOptions(existTaskData.value, currentPageType.value)
    
    // 2. 获取当前模块需要隐藏的名单
    const hiddenList = HIDDEN_ENTITY_CONFIG[currentPageType.value] ?? []
    
    // 3. 如果隐藏名单为空，直接返回全部
    if (!hiddenList.length) return options
    
    // 4. 过滤掉被隐藏的项（以 option.value 匹配，通常 targetName 就是 value）
    return options.filter((item) => !hiddenList.includes(item.value))
  })

  const processOptions = computed(() => {
    if (!selectedEntity.value) return []
    
    // 👇 吊装平台特殊处理：固定提供“原始地貌”和“土石方”两个选项
    if (currentPageType.value === 'lifting') {
      return [
        { label: '原始地貌', value: 0 },
        { label: '土石方', value: 1 }
      ]
    }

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
  const rebarLayerVisible = computed(() => {
    if (currentPageType.value !== 'foundation') return false
    return indicatorOptions.value.some((o) => o.value === 'rebar')
  })

  const onRebarLayerChange = async (layer) => {
    if (!rebarLayerVisible.value || splitCompareActive.value) return
    if (!layer || layer === foundationRebarLayer.value) return
    foundationRebarLayer.value = layer
    await layersApi.setFoundationRebarLayer?.(layer)
  }

  // ── 钢筋面板：简化判断，与天梁版对齐 ──────────────────
  /**
   * 钢筋面板显示条件：
   *   1. 当前是风机基础
   *   2. 用户没点关闭
   *   3. 当前工序的数据里有 rebar（即接口返回了钢筋数据）
   *
   * 不再依赖 indicatorOptions（那依赖 currentGroupedData 完成计算），
   * 避免"数据已到但面板条件因为时序滞后而 false"。
   *
   * @returns {boolean}
   */
  const rebarPanelVisible = computed(() => {
    const visible =
      currentPageType.value === 'foundation'
      && !rebarPanelClosed.value
      && !!foundationData.value?.rebar

    // 排查用日志：正常跑通后可删
    if (currentPageType.value === 'foundation') {
      console.log('[rebar-panel] probe =', {
        visible,
        pageType: currentPageType.value,
        closed: rebarPanelClosed.value,
        hasRebar: !!foundationData.value?.rebar,
        hasPotree: !!foundationData.value?.potree,
        hasCurrentGroupedData: !!currentGroupedData.value,
        groupedKeys: currentGroupedData.value
          ? Object.keys(currentGroupedData.value)
          : null,
        process: selectedProcess.value,
      })
    }

    return visible
  })

  const rebarPanelComparisonIndicator = computed(() =>
    foundationData.value?.rebar?.comparisonIndicators ?? null,
  )

  const closeRebarPanel = () => {
    rebarPanelClosed.value = true
  }

  /**
   * 当前工序有效点云条数。
   *
   * @returns {number} metadata 地址数量
   */
  const potreeUrlCount = computed(() =>
    listPotreeMetadataUrls(currentGroupedData.value?.potree?.output_files)
      .length,
  )

  const beforeCloudDisabled = computed(() => potreeUrlCount.value < 1)
  const afterCloudDisabled = computed(() => potreeUrlCount.value < 2)

  /**
   * 按 output_files 条数套用施工前 / 施工后勾选。
   * 1 条勾选施工前；不少于 2 条勾选施工后；preferBefore 时勾选施工前。
   *
   * @param {string[]|undefined|null} files - potree.output_files
   * @param {boolean} [preferBefore=false] - 为 true 时优先勾选施工前
   * @returns {void}
   */
  const syncCloudOverlaySelection = (files, preferBefore = false) => {
    const count = listPotreeMetadataUrls(files).length
    if (preferBefore && count >= 1) {
      beforeCloudActive.value = true
      afterCloudActive.value = false
      return
    }
    beforeCloudActive.value = count === 1
    afterCloudActive.value = count >= 2
  }

  /**
   * 清空施工前 / 施工后勾选。
   *
   * @returns {void}
   */
  const clearCloudOverlaySelection = () => {
    beforeCloudActive.value = false
    afterCloudActive.value = false
  }

  /**
   * 按施工前 / 施工后勾选加载点云，可叠加。
   *
   * @returns {void}
   */
  const applyCloudOverlay = () => {
    const urls = listPotreeMetadataUrls(
      currentGroupedData.value?.potree?.output_files,
    )
    const selected = []
    if (beforeCloudActive.value && urls[0]) selected.push(urls[0])
    if (afterCloudActive.value && urls[1]) selected.push(urls[1])
    if (!selected.length) {
      viewerApi.unloadPointCloud()
      viewerApi.cloudEmptyHint.value = urls.length ? '' : EMPTY_CLOUD_HINT
      return
    }
    viewerApi.cloudEmptyHint.value = ''
    viewerApi.loadPointCloudGroup(selected, () => {
      viewerApi.setLastCloudRoadKey(getCurrentEntityKey())
    })
  }

  /**
   * 切换施工前或施工后勾选并刷新地图；分屏开启时先退出。
   *
   * @param {'before'|'after'} which - 目标勾选
   * @returns {void}
   */
  const toggleCloudOverlay = (which) => {
    if (which === 'before') {
      if (beforeCloudDisabled.value) return
      beforeCloudActive.value = !beforeCloudActive.value
    } else {
      if (afterCloudDisabled.value) return
      afterCloudActive.value = !afterCloudActive.value
    }
    if (splitCompareActive.value) forceExitSplitCompare()
    applyCloudOverlay()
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

      /**
   * 请求风机基础工序成果。
   * 现在原接口已经返回了完整的 subIndicators，无需额外拼装。
   */
  const fetchFoundationProcessData = (processCode, deviceName = selectedEntity.value) => {
    const rawProjectId = route.query.projectId
    const projectId = Number(rawProjectId)
    const rawCode = Number(processCode)
    
    return api.getDeviceData({
      projectId: Number.isFinite(projectId) ? projectId : rawProjectId,
      deviceName: deviceName,
      processCode: Number.isFinite(rawCode) ? rawCode : processCode,
      previousProcessFlag: true,
    })
  }

  const fetchModuleProcessData = async (processCode) => {
    const page = currentPageType.value
    
    if (page === 'road') return fetchRoadProcessData(processCode)
    if (page === 'foundation') return fetchFoundationProcessData(processCode)
    
    if (page === 'lifting') {
      const codeNum = Number(processCode)
      
      // 拦截：如果是吊装平台的“原始地貌(0)”或“土石方(1)”
      if (codeNum === 0 || codeNum === 1) {
        const liftingName = selectedEntity.value // 比如 P04
        if (!liftingName) return null

        // 1. 将 P 替换为 F，找对应的风机（P04 -> F04）
        const foundationName = liftingName.replace(/^P/i, 'F')
        
        const deviceList = existTaskData.value?.deviceList ?? []
        const matchedDevice = deviceList.find(d => d.targetName === foundationName)
        
        if (!matchedDevice) {
          ElMessage.warning(`未找到对应的风机基础 ${foundationName} 数据`)
          return null
        }

        let targetProcessCode = null

        // 2. 根据吊装平台选中的工序，映射风机基础的工序
        if (codeNum === 0) {
          // 原始地貌 -> 找风机的原始地貌
          const originProcess = matchedDevice.processList?.find(
            p => p.name === '原始地貌' || p.code === 0
          )
          if (originProcess) targetProcessCode = originProcess.code
        } else if (codeNum === 1) {
          // 土石方 -> 找风机的基础回填
          const backfillProcess = matchedDevice.processList?.find(
            p => p.name === '基础回填' || p.code === 6
          )
          if (backfillProcess) targetProcessCode = backfillProcess.code
        }

        if (targetProcessCode === null) {
          ElMessage.warning(`风机基础 ${foundationName} 暂无对应的工序数据`)
          return null
        }

        // 3. 借用风机的对应工序数据返回
        return fetchFoundationProcessData(targetProcessCode, foundationName)
      }
      
      // 如果以后有别的工序（非 0 和 1），则走原来的逻辑
      return getLiftingProcessData(selectedEntity.value, processCode)
    }
    
    if (page === 'booster') {
      return getBoosterProcessData(selectedEntity.value, processCode)
    }
    
    return null
  }
/**
 * 吊装平台土石方的「扫描开挖 / 扫描回填」语义与风机基础相反，
 * 交换两值；设计值、偏差值、其他模块完全不动。
 *
 * 偏差在数学上等于 (a+b)-(c+d)，交换后结果不变，所以汇总卡的
 * "偏差"行仍然正确。
 *
 * @param {object} grouped - parseApiData 返回的按 code 聚合数据
 * @returns {void}
 */
const swapLiftingEarthworkScanValues = (grouped) => {
  if (currentPageType.value !== 'lifting') return
  const ci = grouped?.earthwork_volume?.comparisonIndicators
  if (!ci) return
  const scanCut = ci.excavationScanValue
  const scanFill = ci.backfillScanValue
  if (scanCut == null && scanFill == null) return
  ci.excavationScanValue = scanFill
  ci.backfillScanValue = scanCut
}
/**
 * 吊装平台土石方的「挖方 / 填方」语义与风机基础相反。
 * 在解析阶段一次性交换：
 *   1) comparisonIndicators 的扫描开挖 / 扫描回填；
 *   2) 每个 zone 的 type / featureType / label，
 *      让点云面颜色与气泡窗文案跟着换。
 *
 * 设计值、偏差值（(a+b)-(c+d) 交换后不变）、zone 的 volume / area
 * 均不动；其他模块（road / foundation / booster）直接 return。
 *
 * @param {object} grouped - parseApiData 返回的按 code 聚合数据
 * @returns {void}
 */
const swapLiftingEarthworkSemantics = (grouped) => {
  if (currentPageType.value !== 'lifting') return
  const entry = grouped?.earthwork_volume
  if (!entry) return

  // 1) 汇总卡：扫描开挖 ↔ 扫描回填
  const ci = entry.comparisonIndicators
  if (ci) {
    const scanCut = ci.excavationScanValue
    const scanFill = ci.backfillScanValue
    if (scanCut != null || scanFill != null) {
      ci.excavationScanValue = scanFill
      ci.backfillScanValue = scanCut
    }
  }

  // 2) 点云面 & 气泡窗：type / featureType / label 互换
  for (const item of entry.geometry ?? []) {
    const p = item?.properties
    if (!p) continue

    if (p.type === 'cut') p.type = 'fill'
    else if (p.type === 'fill') p.type = 'cut'

    if (p.featureType === 'cut') p.featureType = 'fill'
    else if (p.featureType === 'fill') p.featureType = 'cut'

    if (p.label === '挖方') p.label = '填方'
    else if (p.label === '填方') p.label = '挖方'
  }
}
  const applyParsedProcessData = (grouped, potreeUrl) => {
    currentGroupedData.value = grouped
    roadData = buildRoadData(grouped)
    foundationData.value = buildFoundationData(grouped)

    const files = grouped?.potree?.output_files
    const preferBefore = currentPageType.value === 'foundation'
      && !!foundationData.value?.rebar
      && !!foundationData.value?.potree
    syncCloudOverlaySelection(files, preferBefore)
    if (listPotreeMetadataUrls(files).length) {
      applyCloudOverlay()
      return
    }

    clearCloudOverlaySelection()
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
  swapLiftingEarthworkSemantics(grouped)   // ← 替换上一轮的 swapLiftingEarthworkScanValues
  applyParsedProcessData(grouped, potreeUrl)
  applyDefaultIndicator(moduleSelection.value)
}

  const handleProcessLoadError = (seq, entityKey, err) => {
    if (seq !== processLoadSeq) return
    ElMessage.error('获取工序数据失败')
    console.error('[applyModuleProcess]', err)
    selectedIndicator.value = null
    roadData = {}
    currentGroupedData.value = null
    clearCloudOverlaySelection()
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

  /**
   * 按当前工序 output_files 判断能否分屏。
   *
   * @returns {boolean} 有效点云不少于 2 条时为 true
   */
  const splitCompareEnabled = computed(() =>
    canSplitCompare(currentGroupedData.value?.potree?.output_files),
  )

  /**
   * 分屏角标：施工前 / 施工后对应的点云目录名。
   *
   * @returns {{before: string, after: string}} 从 output_files 截取的最后一段
   */
  const splitCompareNames = computed(() =>
    getSplitCompareNames(currentGroupedData.value?.potree?.output_files),
  )

  /**
   * 关掉分屏但不恢复钢筋层切云（换工序 / 进模块时用）。
   *
   * @returns {void}
   */
  const forceExitSplitCompare = () => {
    if (!splitCompareActive.value && !viewerApi.isSplitCompareActive?.()) return
    viewerApi.exitSplitCompare()
    splitCompareActive.value = false
  }

  /**
   * 退出分屏，并按施工前 / 施工后勾选恢复点云。
   *
   * @returns {Promise<void>}
   */
  const exitSplitCompareAndRestore = async () => {
    forceExitSplitCompare()
    applyCloudOverlay()
  }

  /**
   * 打开或关闭施工前后分屏。
   *
   * @returns {Promise<void>}
   */
  const onSplitCompareToggle = async () => {
    if (splitCompareActive.value) {
      await exitSplitCompareAndRestore()
      return
    }
    const urls = getSplitCompareUrls(
      currentGroupedData.value?.potree?.output_files,
    )
    if (!urls) return
    splitCompareActive.value = true
    await nextTick()
    const ok = await viewerApi.enterSplitCompare(urls)
    if (ok) return
    viewerApi.exitSplitCompare()
    splitCompareActive.value = false
    ElMessage.warning('施工前点云无法加载，无法分屏')
  }

  const applyModuleProcess = async (processCode) => {
    forceExitSplitCompare()
    const seq = ++processLoadSeq
    foundationRebarLayer.value = 'top'
    rebarPanelClosed.value = false
    layersApi.clearAllLayers()
    popupApi.close()
    viewerApi.cloudEmptyHint.value = ''
    if (!hasSelectValue(processCode) || !selectedEntity.value) {
      selectedIndicator.value = null
      clearCloudOverlaySelection()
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
    forceExitSplitCompare()
    clearCloudOverlaySelection()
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
    resetCamera,
    onClearPath,
  }))

  const onEntityChange = async (val) => {
    selectedEntity.value = val
    await applyDefaultProcessOnPathChange(moduleSelection.value, val)
  }

  const onProcessChange = async (val) => {
    selectedProcess.value = val
    await applyModuleProcess(val)
  }

  const onIndicatorChange = (val) => {
    selectedIndicator.value = val
    layersApi.applyIndicatorLayers(val)
  }

  const onProcessViewTabChange = async (mode) => {
    if (mode === 'split') {
      await onSplitCompareToggle()
      return
    }
    if (mode === 'before' || mode === 'after') toggleCloudOverlay(mode)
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

  /**
   * 筛选条当前展示快照。切模块时先冻住旧快照，避免先空再填。
   *
   * @returns {object} 传给 ModuleFilterBar 的值
   */
  const snapshotFilterBar = () => ({
    entityValue: selectedEntity.value,
    entityOptions: entityOptions.value.slice(),
    processValue: selectedProcess.value,
    processOptions: processOptions.value.slice(),
    processDisabled: !selectedEntity.value,
    indicatorValue: selectedIndicator.value,
    indicatorOptions: indicatorOptions.value.slice(),
    indicatorDisabled: !hasSelectValue(selectedProcess.value)
      || !indicatorOptions.value.length,
    beforeCloudActive: beforeCloudActive.value,
    afterCloudActive: afterCloudActive.value,
    beforeCloudDisabled: beforeCloudDisabled.value,
    afterCloudDisabled: afterCloudDisabled.value,
    rebarLayerVisible: rebarLayerVisible.value,
    rebarLayerValue: foundationRebarLayer.value,
    rebarLayerDisabled: splitCompareActive.value,
    splitCompareActive: splitCompareActive.value,
    splitCompareDisabled: !splitCompareEnabled.value,
  })

  /**
   * 冻住筛选条。已冻结时不覆盖，避免连点切模块时拍到空状态。
   *
   * @returns {void}
   */
  const freezeFilterBar = () => {
    if (filterBarHold.value) return
    const snap = snapshotFilterBar()
    if (!hasSelectValue(snap.entityValue) && !snap.entityOptions.length) return
    filterBarHold.value = snap
  }

  /**
   * 解除筛选条冻结，显示最新的实体 / 工序 / 指标。
   *
   * @returns {void}
   */
  const releaseFilterBar = () => {
    filterBarHold.value = null
  }

  /**
   * 筛选条展示数据：切模块加载期间用冻结快照，就绪后跟实时值。
   *
   * @returns {object} 传给 ModuleFilterBar 的当前展示值
   */
  const filterBar = computed(() => filterBarHold.value ?? snapshotFilterBar())

  const resetSceneForNavigation = () => {
    forceExitSplitCompare()
    processLoadSeq += 1
    layersApi.clearAllLayers()
    popupApi.close()
    selectedEntity.value = null
    selectedProcess.value = null
    selectedIndicator.value = null
    foundationData.value = null
    currentGroupedData.value = null
    foundationRebarLayer.value = 'top'
    rebarPanelClosed.value = false
    roadData = {}
    clearCloudOverlaySelection()
    viewerApi.cloudLoading.value = false
    viewerApi.cloudEmptyHint.value = ''
    viewerApi.clearLastCloudRoadKey()
    viewerApi.clearSavedCamera()
    if (viewerApi.hasPointCloud()) viewerApi.unloadPointCloud()
  }

  const enterCurrentModule = async () => {
    const seq = ++moduleEnterSeq
    freezeFilterBar()
    resetSceneForNavigation()
    try {
      await loadModuleMeta()
      if (seq !== moduleEnterSeq) return
      await applyDefaultPathProcess(moduleSelection.value)
      if (seq !== moduleEnterSeq) return
      if (!entityOptions.value.length) {
        viewerApi.cloudEmptyHint.value = '暂无施工数据'
      }
    } finally {
      if (seq === moduleEnterSeq) releaseFilterBar()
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
    filterBar,
    selectedEntity,
    selectedProcess,
    selectedIndicator,
    beforeCloudActive,
    afterCloudActive,
    beforeCloudDisabled,
    afterCloudDisabled,
    entityOptions,
    processOptions,
    indicatorOptions,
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
    rebarPanelVisible,
    rebarPanelComparisonIndicator,
    closeRebarPanel,
    splitCompareActive,
    splitCompareEnabled,
    splitCompareNames,
    onSplitCompareToggle,
  }
}