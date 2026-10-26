import { inject, nextTick, provide, ref } from 'vue'

export const SHARED_CESIUM_MAP_KEY = 'sharedCesiumMap'

/** 地图页左侧悬浮面板根节点，供 layout 测量可视区域 */
export const MAP_SIDE_PANEL_SELECTOR = '.map-side-panel'

/** 面板展开时的默认让位宽度，避免首帧地球仍居中在整屏 */
export const DEFAULT_MAP_SAFE_LEFT = 750

const MAP_ROUTE_NAMES = [
  'projectOverview',
  'createProject',
  'designData',
  'constructionData',
  'cesium',
]

/**
 * 计算左侧悬浮面板占用的宽度，地图用该值把地球放到右侧可视区中心。
 *
 * @param {HTMLElement|null|undefined} panelEl 侧栏面板根节点
 * @returns {number} 左侧需要让出的像素宽度
 */
export function computeMapSidePanelInset(panelEl) {
  if (!panelEl) return 0
  if (panelEl.classList.contains('collapsed')) {
    const btn = panelEl.querySelector('.collapse-btn')
    return btn ? Math.round(btn.getBoundingClientRect().width) : 0
  }
  return Math.round(panelEl.getBoundingClientRect().width)
}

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
 * 在 layout 中提供共享 Cesium 地图实例及相关状态。
 *
 * @returns {object} 共享地图 API
 */
export function provideSharedCesiumMap() {
  const cesiumMapRef = ref(null)
  const mapMounted = ref(false)
  const mapDataList = ref([])
  const mapRoadCenterLines = ref([])
  const mapSelectedId = ref(null)
  const markerClickHandler = ref(null)
  const roadLineClickHandler = ref(null)
  const fanClickHandler = ref(null)
  const mapFacilities = ref([])
  const facilityClickHandler = ref(null)
  const mapBlankClickHandler = ref(null)
  const mapSafeLeftSync = ref(null)

  /**
   * 注册 layout 中测量左侧面板让位宽度的函数。
   *
   * @param {(() => void)|null} syncFn 测量并写回地图 left 的函数
   * @returns {void}
   */
  function setMapSafeLeftSync(syncFn) {
    mapSafeLeftSync.value = syncFn
  }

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
   * 转发地图道路中心线点击。
   *
   * @param {{data: object, lngLat: {longitude: number, latitude: number}}} payload
   *   点击的折线数据及点击处经纬度
   * @returns {void}
   */
  function onRoadCenterLineClick(payload) {
    roadLineClickHandler.value?.(payload)
  }

  /**
   * 转发地图风机图标点击。
   *
   * @param {{data: object, lngLat: {longitude: number, latitude: number}}} payload
   *   风机点位（含 name、projectId、projectName）及其经纬度
   * @returns {void}
   */
  function onProjectFanClick(payload) {
    fanClickHandler.value?.(payload)
  }

  /**
   * 转发地图吊装平台 / 升压站点击。
   *
   * @param {{data: object, lngLat: {longitude: number, latitude: number}}} payload
   *   设施数据（含 kind、name、projectId、projectName）及气泡窗锚点经纬度
   * @returns {void}
   */
  function onProjectFacilityClick(payload) {
    facilityClickHandler.value?.(payload)
  }

  /**
   * 转发地图空白处左键点击，供当前面板关闭气泡窗。
   *
   * @returns {void}
   */
  function onMapBlankClick() {
    mapBlankClickHandler.value?.()
  }

  /**
   * 设置地图吊装平台 / 升压站数据。
   *
   * @param {Array<object>} facilities 设施列表
   * @returns {void}
   */
  function setMapFacilities(facilities) {
    mapFacilities.value = Array.isArray(facilities) ? facilities : []
  }

  /**
   * 清空地图吊装平台 / 升压站。
   *
   * @returns {void}
   */
  function clearMapFacilities() {
    mapFacilities.value = []
  }

  /**
   * 相机飞到单个吊装平台 / 升压站。
   *
   * @param {object} facility 设施数据（含 positions）
   * @returns {boolean} 已发起飞行时为 true
   */
  function focusFacility(facility) {
    return Boolean(cesiumMapRef.value?.focusFacility(facility))
  }

  /**
   * 飞行到指定项目。
   *
   * @param {object} item 项目数据
   * @returns {void}
   */
  function focusProject(item) {
    cesiumMapRef.value?.focusProject(item)
  }

  /**
   * 按当前项目点飞到适配视角。初始化不会自动调用。
   *
   * @returns {void}
   */
  function fitToProjectMarkers() {
    cesiumMapRef.value?.fitToProjectMarkers()
  }

  /**
   * 设置地图道路中心线折线数据。
   *
   * @param {Array<object>} lines 折线列表
   * @returns {void}
   */
  function setMapRoadCenterLines(lines) {
    mapRoadCenterLines.value = Array.isArray(lines) ? lines : []
  }

  /**
   * 清空地图道路中心线。
   *
   * @returns {void}
   */
  function clearMapRoadCenterLines() {
    mapRoadCenterLines.value = []
  }

  /**
   * 相机飞到当前道路中心线范围。
   *
   * @returns {boolean} 已发起飞行时为 true
   */
  function flyToRoadCenterLines() {
    return Boolean(cesiumMapRef.value?.flyToRoadCenterLines())
  }

  /**
   * 相机飞到单条道路中心线。
   *
   * @param {object} line 道路折线（含 positions）
   * @returns {boolean} 已发起飞行时为 true
   */
  function focusRoadLine(line) {
    return Boolean(cesiumMapRef.value?.focusRoadLine(line))
  }

  /**
   * 相机飞到单个风机。
   *
   * @param {{lng: number, lat: number}} point 风机点位
   * @returns {boolean} 已发起飞行时为 true
   */
  function focusFanPoint(point) {
    return Boolean(cesiumMapRef.value?.focusFanPoint(point))
  }

  /**
   * 通知地图容器尺寸变化后重绘。
   *
   * @returns {void}
   */
  function resizeMapView() {
    mapSafeLeftSync.value?.()
    cesiumMapRef.value?.resizeMapView()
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
    cesiumMapRef,
    mapMounted,
    mapDataList,
    mapRoadCenterLines,
    mapSelectedId,
    markerClickHandler,
    roadLineClickHandler,
    fanClickHandler,
    mapFacilities,
    facilityClickHandler,
    mapBlankClickHandler,
    ensureMapMounted,
    onProjectMarkerClick,
    onRoadCenterLineClick,
    onProjectFanClick,
    onProjectFacilityClick,
    onMapBlankClick,
    setMapFacilities,
    clearMapFacilities,
    focusFacility,
    focusProject,
    fitToProjectMarkers,
    setMapRoadCenterLines,
    clearMapRoadCenterLines,
    flyToRoadCenterLines,
    focusRoadLine,
    focusFanPoint,
    resizeMapView,
    resizeMapViewSoon,
    setMapSafeLeftSync,
  }
  provide(SHARED_CESIUM_MAP_KEY, api)
  return api
}

/**
 * 在项目管理及子面板中使用共享地图。
 *
 * @returns {object} 共享地图 API
 */
export function useSharedCesiumMap() {
  const api = inject(SHARED_CESIUM_MAP_KEY, null)
  if (!api) {
    throw new Error('useSharedCesiumMap 必须在带共享地图的 layout 内使用')
  }
  return api
}
