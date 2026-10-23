import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { getExistTaskData } from '@/api/modules/project'
import { FAN_ICON_HEIGHT } from '@/utils/cesiumProjectFanUtils'
import { resolveTaskCurrentProcess } from './overviewFormat'

/** 风机图标近处最大放大倍数，与 buildFanEntityOptions 的 scaleByDistance 一致 */
const FAN_ICON_MAX_SCALE = 1.4

/** 气泡窗类型 → getExistTaskData 返回中的任务列表字段 */
const TASK_LIST_KEYS = {
  road: 'roadList',
  fan: 'deviceList',
  hoist: 'hoistPlatformList',
  substation: 'substationList',
}

/** 气泡窗类型 → 点云页 pageType；道路走点云页默认的道路模块 */
const COMPARE_PAGE_TYPES = {
  fan: 'foundation',
  hoist: 'lifting',
  substation: 'booster',
}

/**
 * 项目总览道路 / 风机 / 吊装平台 / 升压站气泡窗：点击地图要素后展示施工信息，并可跳转指标对比。
 *
 * @returns {{
 *   taskPopup: import('vue').Ref<object|null>,
 *   openRoadPopup: Function,
 *   openFanPopup: Function,
 *   openFacilityPopup: Function,
 *   closeTaskPopup: Function,
 *   resetTaskCache: Function,
 *   openTaskCompare: Function,
 * }} 气泡窗状态与操作
 */
export function useOverviewTaskPopup() {
  const router = useRouter()
  const taskPopup = ref(null)
  /** projectId → 项目已有施工任务的请求 */
  const taskCache = new Map()
  let openSeq = 0

  /**
   * 请求项目已有施工任务；接口失败时抛错，避免把失败结果当成「无工序」缓存。
   *
   * @param {number|string} projectId - 项目 ID
   * @returns {Promise<object>} getExistTaskData 返回的 data
   */
  async function requestExistTaskData(projectId) {
    const res = await getExistTaskData(projectId)
    if (res?.code !== 200) throw new Error(res?.msg || '获取施工工序失败')
    return res.data ?? {}
  }

  /**
   * 拉取项目已有施工任务，同一项目只请求一次，失败时不缓存。
   *
   * @param {number|string} projectId - 项目 ID
   * @returns {Promise<object>} getExistTaskData 返回的 data，失败时为空对象
   */
  function loadExistTaskData(projectId) {
    const key = String(projectId)
    if (!taskCache.has(key)) {
      const request = requestExistTaskData(projectId).catch((err) => {
        taskCache.delete(key)
        console.error('获取施工工序失败:', projectId, err)
        return {}
      })
      taskCache.set(key, request)
    }
    return taskCache.get(key)
  }

  /**
   * 生成气泡窗初始数据。
   *
   * @param {'road'|'fan'|'hoist'|'substation'} kind - 气泡窗类型
   * @param {{projectId: *, projectName: string, name: string, roadType?: *}} target
   *   道路折线、风机点位或吊装平台 / 升压站
   * @param {{longitude: number, latitude: number}} lngLat - 锚点经纬度
   * @returns {object} 气泡窗数据
   */
  function buildTaskPopupState(kind, target, lngLat) {
    return {
      kind,
      projectId: target.projectId,
      projectName: target.projectName,
      targetName: target.name,
      roadType: kind === 'road' ? target.roadType : null,
      lngLat,
      anchorOffset: kind === 'fan' ? Math.ceil(FAN_ICON_HEIGHT * FAN_ICON_MAX_SCALE) : 0,
      currentProcess: '',
      startDate: '',
      endDate: '',
      loading: true,
    }
  }

  /**
   * 打开气泡窗并补全当前工序。
   *
   * @param {'road'|'fan'|'hoist'|'substation'} kind - 气泡窗类型
   * @param {{data: object, lngLat: {longitude: number, latitude: number}}} payload - 点击参数
   * @returns {Promise<void>}
   */
  async function openTaskPopup(kind, { data, lngLat }) {
    if (!TASK_LIST_KEYS[kind] || !data || data.projectId == null || !lngLat) return
    const seq = ++openSeq
    taskPopup.value = buildTaskPopupState(kind, data, lngLat)
    const existTaskData = await loadExistTaskData(data.projectId)
    if (seq !== openSeq || !taskPopup.value) return
    taskPopup.value = {
      ...taskPopup.value,
      currentProcess: resolveTaskCurrentProcess(existTaskData[TASK_LIST_KEYS[kind]], data.name),
      loading: false,
    }
  }

  /**
   * 打开道路气泡窗。
   *
   * @param {{data: object, lngLat: {longitude: number, latitude: number}}} payload
   *   道路折线（含 projectId、projectName、name、roadType）及点击处经纬度
   * @returns {Promise<void>}
   */
  function openRoadPopup(payload) {
    return openTaskPopup('road', payload)
  }

  /**
   * 打开风机气泡窗。
   *
   * @param {{data: object, lngLat: {longitude: number, latitude: number}}} payload
   *   风机点位（含 projectId、projectName、name）及其经纬度
   * @returns {Promise<void>}
   */
  function openFanPopup(payload) {
    return openTaskPopup('fan', payload)
  }

  /**
   * 打开吊装平台 / 升压站气泡窗，类型取设施的 kind。
   *
   * @param {{data: object, lngLat: {longitude: number, latitude: number}}} payload
   *   设施（含 kind、projectId、projectName、name）及气泡窗锚点经纬度
   * @returns {Promise<void>}
   */
  function openFacilityPopup(payload) {
    return openTaskPopup(payload?.data?.kind, payload)
  }

  /**
   * 关闭气泡窗，丢弃未返回的请求结果。
   *
   * @returns {void}
   */
  function closeTaskPopup() {
    openSeq += 1
    taskPopup.value = null
  }

  /**
   * 清空施工任务缓存，列表刷新后重新拉取。
   *
   * @returns {void}
   */
  function resetTaskCache() {
    taskCache.clear()
  }

  /**
   * 组装跳转点云页的路由参数：道路进道路工程并预选路段，
   * 风机 / 吊装平台 / 升压站进对应模块并按 targetName 预选。
   *
   * @param {object} task - 气泡窗数据
   * @returns {object} 路由 query
   */
  function buildCompareQuery(task) {
    const query = { projectId: task.projectId, projectName: task.projectName }
    const pageType = COMPARE_PAGE_TYPES[task.kind]
    if (pageType) {
      return { ...query, pageType, targetName: task.targetName }
    }
    query.roadName = task.targetName
    if (task.roadType != null) query.roadType = task.roadType
    return query
  }

  /**
   * 跳转点云可视化页查看指标对比。
   *
   * @param {object|null} task - 气泡窗数据
   * @returns {void}
   */
  function openTaskCompare(task) {
    if (!task) return
    router.push({ path: '/potree', query: buildCompareQuery(task) })
  }

  return {
    taskPopup,
    openRoadPopup,
    openFanPopup,
    openFacilityPopup,
    closeTaskPopup,
    resetTaskCache,
    openTaskCompare,
  }
}
