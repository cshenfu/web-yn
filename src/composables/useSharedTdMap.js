import { inject, nextTick, provide, ref } from 'vue'

export const SHARED_TD_MAP_KEY = 'sharedTdMap'

const MAP_ROUTE_NAMES = [
  'projectManage',
  'createProject',
  'designData',
  'constructionData',
]

/**
 * 判断当前路由是否应展示共享地图。
 *
 * @param {string|symbol|undefined|null} name 路由 name
 * @returns {boolean} 是否为地图页
 */
export function isMapRouteName(name) {
  return MAP_ROUTE_NAMES.includes(name)
}

/**
 * 在 layout 中提供共享天地图实例及相关状态。
 *
 * @returns {object} 共享地图 API
 */
export function provideSharedTdMap() {
  const tdMapRef = ref(null)
  const mapMounted = ref(false)
  const mapDataList = ref([])
  const mapSelectedId = ref(null)
  const markerClickHandler = ref(null)

  /**
   * 首次进入地图页时挂载地图，之后不再销毁。
   *
   * @returns {void}
   */
  function ensureMapMounted() {
    mapMounted.value = true
  }

  /**
   * 转发地图项目标记点击。
   *
   * @param {{type: string, data: object}} payload 点击参数
   * @returns {void}
   */
  function onProjectMarkerClick(payload) {
    markerClickHandler.value?.(payload)
  }

  /**
   * 飞行到指定项目。
   *
   * @param {object} item 项目数据
   * @returns {void}
   */
  function focusProject(item) {
    tdMapRef.value?.focusProject(item)
  }

  /**
   * 按当前项目标记适配地图视角。
   *
   * @returns {void}
   */
  function fitToProjectMarkers() {
    tdMapRef.value?.fitToProjectMarkers()
  }

  /**
   * 通知地图容器尺寸变化后重绘。
   *
   * @returns {void}
   */
  function resizeMapView() {
    tdMapRef.value?.resizeMapView()
  }

  /**
   * 下一帧再触发地图重绘，供面板展开/收起使用。
   *
   * @returns {void}
   */
  function resizeMapViewSoon() {
    nextTick(() => {
      resizeMapView()
    })
  }

  const api = {
    tdMapRef,
    mapMounted,
    mapDataList,
    mapSelectedId,
    markerClickHandler,
    ensureMapMounted,
    onProjectMarkerClick,
    focusProject,
    fitToProjectMarkers,
    resizeMapView,
    resizeMapViewSoon,
  }
  provide(SHARED_TD_MAP_KEY, api)
  return api
}

/**
 * 在项目管理及子面板中使用共享地图。
 *
 * @returns {object} 共享地图 API
 */
export function useSharedTdMap() {
  const api = inject(SHARED_TD_MAP_KEY, null)
  if (!api) {
    throw new Error('useSharedTdMap 必须在带共享地图的 layout 内使用')
  }
  return api
}
