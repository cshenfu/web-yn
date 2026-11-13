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
 * 面板收起后不再为三角按钮留白，按钮叠在地图上，避免左侧露出底图缝。
 *
 * @param {HTMLElement|null|undefined} panelEl 侧栏面板根节点
 * @returns {number} 左侧需要让出的像素宽度
 */
export function computeMapSidePanelInset(panelEl) {
  if (!panelEl) return 0
  if (panelEl.classList.contains('collapsed')) return 0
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
   * 转发地图空白处左键点击，供当前面板关闭气泡窗。
   *
   * @returns {void}
   */
  function onMapBlankClick() {
    mapBlankClickHandler.value?.()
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
   * 绘制多边形
   * @param {Array} pointData 多边形坐标 [[lng, lat], ...]
   * @param {string} type 类型
   * @param {string} key 图层 key
   */
  function addPolygon(pointData, type = 'polygon', key) {
    return cesiumMapRef.value?.addPolygon(pointData, type, key)
  }

  /**
   * 绘制风机点位
   * @param {Array} markerData 点位数据 [{longitude, latitude, name}]
   * @param {string} type 类型
   * @param {string} key 图层 key
   */
  function addMarkerFan(markerData, type = 'fan', key) {
    return cesiumMapRef.value?.addMarkerFan(markerData, type, key)
  }

  /**
   * 视角飞行到指定图层
   * @param {string} id 图层 key
   */
  function flyToLayer(id) {
    return cesiumMapRef.value?.flyToLayer(id)
  }

  /**
   * 清空指定图层
   * @param {string} id 图层 key
   */
  function clearLayer(id) {
    return cesiumMapRef.value?.clearLayer(id)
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

    function drawPreviewArea(coordinates) {
    return cesiumMapRef.value?.drawPreviewArea(coordinates)
  }

  function drawPreviewFans(fjContent) {
    return cesiumMapRef.value?.drawPreviewFans(fjContent)
  }

  function clearPreviewGraphics() {
    return cesiumMapRef.value?.clearPreviewGraphics()
  }


    /**
   * 暂停地球自转
   */
  function pauseRotate() {
    cesiumMapRef.value?.pauseRotate()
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
    mapBlankClickHandler,
    ensureMapMounted,
    onProjectMarkerClick,
    onMapBlankClick,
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
    addPolygon,
    addMarkerFan,
    flyToLayer,
    clearLayer,
    pauseRotate, 
    drawPreviewArea,
    drawPreviewFans,
    clearPreviewGraphics,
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
