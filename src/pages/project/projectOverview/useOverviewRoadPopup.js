import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { getExistTaskData } from '@/api/modules/project'
import { resolveRoadCurrentProcess } from './overviewFormat'

/**
 * 项目总览道路气泡窗：点击道路中心线后展示路段施工信息，并可跳转指标对比。
 *
 * @returns {{
 *   roadPopup: import('vue').Ref<object|null>,
 *   openRoadPopup: Function,
 *   closeRoadPopup: Function,
 *   resetRoadProcessCache: Function,
 *   openRoadCompare: Function,
 * }} 气泡窗状态与操作
 */
export function useOverviewRoadPopup() {
  const router = useRouter()
  const roadPopup = ref(null)
  /** projectId → 各路段已有工序列表的请求 */
  const processCache = new Map()
  let openSeq = 0

  /**
   * 请求项目各路段已有工序；接口失败时抛错，避免把失败结果当成「无工序」缓存。
   *
   * @param {number|string} projectId - 项目 ID
   * @returns {Promise<Array<object>>} 路段工序列表
   */
  async function requestRoadProcessList(projectId) {
    const res = await getExistTaskData(projectId)
    if (res?.code !== 200) throw new Error(res?.msg || '获取路段施工工序失败')
    return Array.isArray(res.data?.roadList) ? res.data.roadList : []
  }

  /**
   * 拉取项目各路段已有工序，同一项目只请求一次，失败时不缓存。
   *
   * @param {number|string} projectId - 项目 ID
   * @returns {Promise<Array<object>>} 路段工序列表
   */
  function loadRoadProcessList(projectId) {
    const key = String(projectId)
    if (!processCache.has(key)) {
      const request = requestRoadProcessList(projectId).catch((err) => {
        processCache.delete(key)
        console.error('获取路段施工工序失败:', projectId, err)
        return []
      })
      processCache.set(key, request)
    }
    return processCache.get(key)
  }

  /**
   * 由道路折线和点击位置生成气泡窗初始数据。
   *
   * @param {object} line - 道路中心线折线（含 projectId、projectName、name、roadType）
   * @param {{longitude: number, latitude: number}} lngLat - 点击处经纬度
   * @returns {object} 气泡窗数据
   */
  function buildRoadPopupState(line, lngLat) {
    return {
      projectId: line.projectId,
      projectName: line.projectName,
      roadName: line.name,
      roadType: line.roadType,
      lngLat,
      currentProcess: '',
      startDate: '',
      endDate: '',
      loading: true,
    }
  }

  /**
   * 打开道路气泡窗并补全当前工序。
   *
   * @param {{data: object, lngLat: {longitude: number, latitude: number}}} payload - 点击参数
   * @returns {Promise<void>}
   */
  async function openRoadPopup({ data, lngLat }) {
    if (!data || data.projectId == null || !lngLat) return
    const seq = ++openSeq
    roadPopup.value = buildRoadPopupState(data, lngLat)
    const list = await loadRoadProcessList(data.projectId)
    if (seq !== openSeq || !roadPopup.value) return
    roadPopup.value = {
      ...roadPopup.value,
      currentProcess: resolveRoadCurrentProcess(list, data.name),
      loading: false,
    }
  }

  /**
   * 关闭道路气泡窗，丢弃未返回的请求结果。
   *
   * @returns {void}
   */
  function closeRoadPopup() {
    openSeq += 1
    roadPopup.value = null
  }

  /**
   * 清空路段工序缓存，列表刷新后重新拉取。
   *
   * @returns {void}
   */
  function resetRoadProcessCache() {
    processCache.clear()
  }

  /**
   * 跳转道路工程可视化页并预选该路段。
   *
   * @param {object|null} road - 气泡窗数据
   * @returns {void}
   */
  function openRoadCompare(road) {
    if (!road) return
    const query = {
      projectId: road.projectId,
      projectName: road.projectName,
      roadName: road.roadName,
    }
    if (road.roadType != null) query.roadType = road.roadType
    router.push({ path: '/potree', query })
  }

  return { roadPopup, openRoadPopup, closeRoadPopup, resetRoadProcessCache, openRoadCompare }
}
