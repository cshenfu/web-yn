<template>
    <div class="tdMap-template" :style="{ height: mapHeight }">
      <div ref="mapRef" class="tianditu-map"></div>
      <slot></slot>
    </div>
  </template>
  
  <script setup>
  import { ref, computed, onMounted, onBeforeUnmount, nextTick, watch } from 'vue'
  import eventBus from '@/utils/eventBus'
  import { tdKeyList } from '@/assets/js/static'
  import {
    createHdImageryLayer,
    createTdtBasemapLayers,
    HD_IMAGERY_MAX_ZOOM,
  } from '@/utils/mapLayers'
  
  import iconFan from '@/assets/img/mapIcon/fengji.png'
  import iconFan1 from '@/assets/img/mapIcon/fan.png'
  import iconBooster from '@/assets/img/mapIcon/shengyazhan.png'
  import iconTower from '@/assets/img/mapIcon/cefengta.png'
  import iconTower1 from '@/assets/img/mapIcon/zhongchidu.png'
  import iconSubStation from '@/assets/img/mapIcon/jieruzhan.png'
  
  const props = defineProps({
    height: {
      type: [Number, String],
      default: '100%'
    },
  
    // hd / satellite：高清影像（默认）；normal / tdt：天地图备用底图
    mapType: {
      type: String,
      default: 'hd'
    },
  
    center: {
      type: Array,
      default: () => [104.40769, 37.19945]
    },
  
    zoom: {
      type: Number,
      default: 5
    },
  
    // 父组件直接传项目列表，组件自动添加项目标记
    dataList: {
      type: Array,
      default: () => []
    },
  
    // 是否显示项目信息弹窗
    showProjectInfoWindow: {
      type: Boolean,
      default: true
    },
  
    // eventBus 标记点击时是否显示信息窗
    showWinInfo: {
      type: Boolean,
      default: false
    },
  
    // dataList 改变后是否自动适配视角
    autoFitProjectView: {
      type: Boolean,
      default: true
    },
  
    // 当前选中的项目 id，用于打开名称气泡
    selectedId: {
      type: [Number, String],
      default: null
    }
  })
  
  const emit = defineEmits(['map-ready', 'project-marker-click', 'marker-click'])
  
  const mapRef = ref(null)
  
  const mapHeight = computed(() => {
    return typeof props.height === 'number' ? `${props.height}px` : props.height
  })
  
  const tdKey = tdKeyList[Math.floor(Math.random() * tdKeyList.length)]
  
  let map = null
  let baseLayers = []
  let projectMarkers = []
  let zoomValue = props.zoom
  
  const markTypeOptions = {
    fan: {
      icon: iconFan,
      iconSize: [20, 22]
    },
    fan1: {
      icon: iconFan1,
      iconSize: [20, 22]
    },
    booster: {
      icon: iconBooster,
      iconSize: [20, 22]
    },
    tower: {
      icon: iconTower,
      iconSize: [20, 22]
    },
    tower1: {
      icon: iconTower1,
      iconSize: [20, 22]
    },
    subStation: {
      icon: iconSubStation,
      iconSize: [20, 22]
    }
  }
  
  const PROJECT_STATUS_COLORS = {
    PENDING: '#909399',
    IN_PROGRESS: '#409EFF',
    SUSPENDED: '#E6A23C',
    COMPLETED: '#67C23A'
  }
  
  const LEGACY_STATUS_MAP = {
    7: 'IN_PROGRESS',
    4: 'SUSPENDED',
    3: 'PENDING'
  }
  
  const projectIconUrlCache = {}
  
  /**
   * 是否使用天地图备用底图。
   *
   * @returns {boolean} true 表示加载天地图，否则加载高清影像
   */
  const useTdtBackup = () => {
    return props.mapType === 'normal' || props.mapType === 'tdt'
  }
  
  /**
   * 按当前 mapType 添加底图：默认高清影像，天地图仅作备用。
   *
   * @returns {void}
   */
  const setMapLayers = () => {
    if (!map) return
  
    baseLayers.forEach((layer) => {
      map.removeLayer(layer)
    })
    baseLayers = []
  
    if (useTdtBackup()) {
      const tdtType = props.mapType === 'normal' ? 'normal' : 'satellite'
      const tdtLayers = createTdtBasemapLayers({ tdKey, mapType: tdtType })
      tdtLayers.forEach((layer) => {
        map.addLayer(layer)
      })
      baseLayers = tdtLayers
      return
    }
  
    const hdLayer = createHdImageryLayer()
    map.addLayer(hdLayer)
    baseLayers = [hdLayer]
  }
  
  const initMap = async () => {
    await nextTick()
  
    if (!window.T) {
      console.error('天地图 JS API 未加载')
      return
    }
  
    if (!mapRef.value) return
  
    map = new window.T.Map(mapRef.value, {
      maxZoom: HD_IMAGERY_MAX_ZOOM,
      minZoom: 1
    })
  
    setMapLayers()
  
    map.centerAndZoom(
      new window.T.LngLat(props.center[0], props.center[1]),
      props.zoom
    )
  
    map.enableScrollWheelZoom()
  
    const controlContainer = document.getElementsByClassName('tdt-control-container')[0]
    if (controlContainer) {
      controlContainer.style.display = 'none'
    }
  
    emit('map-ready', map)
  }
  
  /**
   * 解析项目状态，兼容旧的 7/4/3 状态码。
   *
   * @param {object} item - 项目数据
   * @returns {string} 四态字符串
   */
  const resolveProjectStatus = (item) => {
    if (item?.status) return item.status
    return LEGACY_STATUS_MAP[item?.projectStatus] || 'PENDING'
  }
  
  /**
   * 绘制定位针针身。
   *
   * @param {CanvasRenderingContext2D} ctx - 画布上下文
   * @param {string} color - 填充色
   * @returns {void}
   */
  const drawPinBody = (ctx, color) => {
    ctx.beginPath()
    ctx.moveTo(14, 1)
    ctx.bezierCurveTo(7, 1, 2, 6.4, 2, 13.2)
    ctx.bezierCurveTo(2, 22.5, 14, 35, 14, 35)
    ctx.bezierCurveTo(14, 35, 26, 22.5, 26, 13.2)
    ctx.bezierCurveTo(26, 6.4, 21, 1, 14, 1)
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
  }
  
  /**
   * 绘制定位针中心白点。
   *
   * @param {CanvasRenderingContext2D} ctx - 画布上下文
   * @returns {void}
   */
  const drawPinInnerDot = (ctx) => {
    ctx.beginPath()
    ctx.arc(14, 13, 5, 0, Math.PI * 2)
    ctx.fillStyle = '#fff'
    ctx.fill()
  }
  
  /**
   * 按状态色生成定位针 PNG。
   *
   * @param {string} color - 十六进制颜色
   * @returns {string} PNG data URL
   */
  const createPinIconUrl = (color) => {
    if (projectIconUrlCache[color]) return projectIconUrlCache[color]
    const canvas = document.createElement('canvas')
    canvas.width = 28
    canvas.height = 36
    const ctx = canvas.getContext('2d')
    ctx.shadowColor = 'rgba(0,0,0,0.28)'
    ctx.shadowBlur = 4
    ctx.shadowOffsetY = 2
    drawPinBody(ctx, color)
    ctx.shadowColor = 'transparent'
    ctx.shadowBlur = 0
    ctx.shadowOffsetY = 0
    drawPinInnerDot(ctx)
    const url = canvas.toDataURL('image/png')
    projectIconUrlCache[color] = url
    return url
  }
  
  /**
   * 按项目状态创建天地图图标。
   *
   * @param {string} status - 项目状态
   * @returns {object} 天地图 Icon
   */
  const getProjectMarkerIcon = (status) => {
    const color = PROJECT_STATUS_COLORS[status] || PROJECT_STATUS_COLORS.PENDING
    return new window.T.Icon({
      iconUrl: createPinIconUrl(color),
      iconSize: new window.T.Point(28, 36),
      iconAnchor: new window.T.Point(14, 36)
    })
  }
  
  /**
   * 转义信息窗文本，避免项目名注入 HTML。
   *
   * @param {string} text - 原始文本
   * @returns {string} 转义后的文本
   */
  const escapeHtml = (text) => String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
  
  /**
   * 信息窗只展示项目名。
   *
   * @param {object} data - 项目数据
   * @returns {string} 信息窗 HTML
   */
  const createProjectInfoWindowContent = (data) => {
    const name = escapeHtml(data?.projectName || '-')
    return `<div class="td-project-info-window">
      <div class="td-project-info-title">${name}</div>
    </div>`
  }
  
  /**
   * 从 latLngCenter 或经纬度字段解析项目中心点。
   *
   * @param {object} item - 项目数据
   * @returns {object|null} 天地图 LngLat，无法解析时返回 null
   */
  const parseProjectLngLat = (item) => {
    if (!item || !window.T) return null
    let latitude = Number(item.latitude)
    let longitude = Number(item.longitude)
    if (item.latLngCenter) {
      const [latStr, lngStr] = String(item.latLngCenter).split(',')
      latitude = Number(latStr)
      longitude = Number(lngStr)
    }
    if (!latitude || !longitude) return null
    return new window.T.LngLat(longitude, latitude)
  }
  
  /**
   * 清除已绘制的项目标记和名称气泡。
   *
   * @returns {void}
   */
  const clearProjectMarkers = () => {
    if (!map) return
    projectMarkers.forEach((entry) => {
      const marker = entry.marker || entry
      if (marker.closeInfoWindow) marker.closeInfoWindow()
      map.removeOverLay(marker)
    })
    projectMarkers = []
    if (map.closeInfoWindow) map.closeInfoWindow()
  }
  
  /**
   * 打开指定标记的项目名气泡。
   *
   * @param {object|undefined} entry - 标记缓存项
   * @returns {void}
   */
  const openProjectNameWindow = (entry) => {
    if (!entry || !props.showProjectInfoWindow) return
    entry.marker.openInfoWindow(entry.infoWindow)
  }
  
  /**
   * 按项目 id 查找标记缓存。
   *
   * @param {number|string} id - 项目 id
   * @returns {object|undefined} 标记缓存项
   */
  const findProjectMarkerEntry = (id) => {
    if (id === null || id === undefined) return undefined
    return projectMarkers.find((entry) => String(entry.item.id) === String(id))
  }
  
  /**
   * 为当前选中项目打开名称气泡。
   *
   * @returns {void}
   */
  const showSelectedProjectWindow = () => {
    openProjectNameWindow(findProjectMarkerEntry(props.selectedId))
  }
  
  /**
   * 将地图中心移到指定项目并打开名称气泡。
   *
   * @param {object} item - 项目数据，需含 id
   * @returns {void}
   */
  const focusProject = (item) => {
    if (!map || !item) return
    const entry = findProjectMarkerEntry(item.id)
    if (!entry) return
    map.centerAndZoom(entry.point, 10)
    openProjectNameWindow(entry)
  }
  
  /**
   * 为单个项目创建地图标记。
   *
   * @param {object} item - 项目数据
   * @returns {object|null} 标记缓存项
   */
  const createProjectMarker = (item) => {
    const point = parseProjectLngLat(item)
    if (!point) return null
    const icon = getProjectMarkerIcon(resolveProjectStatus(item))
    const marker = new window.T.Marker(point, {
      icon,
      type: 'projectMarker',
      rawData: item
    })
    const infoWindow = new window.T.InfoWindow(createProjectInfoWindowContent(item), {
      offset: new window.T.Point(0, -36),
      autoPan: false
    })
    marker.addEventListener('click', function () {
      emit('project-marker-click', { type: 'click', data: item })
      if (props.showProjectInfoWindow) this.openInfoWindow(infoWindow)
    })
    map.addOverLay(marker)
    return { marker, item, infoWindow, point }
  }
  
  /**
   * 按点位数量适配地图视角。
   *
   * @param {Array<object>} points - 天地图坐标点
   * @returns {void}
   */
  const fitProjectMarkersView = (points) => {
    if (!props.autoFitProjectView || !points.length) return
    if (points.length === 1) {
      map.centerAndZoom(points[0], 10)
      return
    }
    map.setViewport(points)
  }
  
  /**
   * 根据当前页列表重绘项目标记，不改变地图视角。
   *
   * @returns {void}
   */
  const renderProjectMarkers = () => {
    if (!map) return
    clearProjectMarkers()
    if (!props.dataList || !props.dataList.length) return
    props.dataList.forEach((item) => {
      try {
        const entry = createProjectMarker(item)
        if (!entry) return
        projectMarkers.push(entry)
      } catch (error) {
        console.warn('项目点位添加失败：', item, error)
      }
    })
    showSelectedProjectWindow()
  }

  /**
   * 按当前项目标记适配地图视角。
   *
   * @returns {void}
   */
  const fitToProjectMarkers = () => {
    const points = projectMarkers.map((entry) => entry.point)
    fitProjectMarkersView(points)
  }
  
  const removeOverlaysByType = (type, key) => {
    if (!map) return
  
    const overlays = map.getOverlays() || []
  
    overlays.forEach((item) => {
      if (!item.options) return
  
      if (key) {
        if (item.options.customKey === key) {
          map.removeOverLay(item)
        }
      } else if (item.options.type === type) {
        map.removeOverLay(item)
      }
    })
  }
  
  const setWinInfo = (target, marker) => {
    if (!map || !target?.options?.info) return
  
    const html = `<p>${target.options.info}</p>`
  
    const infoWin = new window.T.InfoWindow('<div class="info-win-template"></div>', {
      closeButton: false
    })
  
    infoWin.setLngLat([target.or.lng, target.or.lat])
    infoWin.setContent(html)
  
    marker.openInfoWindow(infoWin)
    map.centerAndZoom(new window.T.LngLat(target.or.lng, target.or.lat), map.getZoom())
  
    eventBus.emit('setWinInfo', target.options.info)
  }
  
  const addMarkerFan = async (markerData, type = 'fan', key) => {
    if (!markerData || !markerData.length) return
  
    if (!map) {
      await initMap()
    }
  
    removeOverlaysByType(type, key)
  
    const iconOption = markTypeOptions[type] || markTypeOptions.other
  
    const icon = new window.T.Icon({
      iconUrl: iconOption.icon,
      iconSize: new window.T.Point(iconOption.iconSize[0], iconOption.iconSize[1])
    })
  
    const points = []
  
    markerData.forEach((item) => {
      if (!item.longitude || !item.latitude) return
  
      const point = new window.T.LngLat(item.longitude, item.latitude)
  
      const marker = new window.T.Marker(point, {
        type,
        icon,
        info: item.info || item.name || '',
        customKey: key,
        rawData: item
      })
  
      marker.on('click', function ({ target }) {
        emit('marker-click', {
          type,
          data: item
        })
  
        if (target.options.info) {
          setWinInfo(target, this)
        }
      })
  
      map.addOverLay(marker)
      points.push(point)
    })
  
    if (points.length === 1) {
      map.centerAndZoom(points[0], 12)
    } else if (points.length > 1) {
      map.setViewport(points)
    }
  }
  
  const formatPolygonData = (data) => {
    const result = []
  
    data?.forEach((polygon, index) => {
      result[index] = []
  
      polygon.forEach((point) => {
        result[index].push(new window.T.LngLat(point[1], point[0]))
      })
    })
  
    return result
  }
  
  const addPolygon = async (pointData, type = 'point', key) => {
    if (!pointData || !pointData.length) return
  
    if (!map) {
      await initMap()
    }
  
    removeOverlaysByType(type, key)
  
    const points = formatPolygonData(pointData)
  
    if (!points[0]) return
  
    if (points[0].length > 1) {
      points.forEach((item) => {
        const styleObj = {
          color: '#24D28F',
          weight: 2,
          opacity: 1,
          fillColor: '#24D28F',
          fillOpacity: 0.1,
          type
        }
  
        if (type === 'fanPolygon') {
          styleObj.color = '#fcba5f'
          styleObj.fillColor = '#fcba5f'
        }
  
        if (type === 'boosterPolygon') {
          styleObj.color = '#7df9ff'
          styleObj.fillColor = '#7df9ff'
          styleObj.customKey = key
        }
  
        const polygon = new window.T.Polygon([item], styleObj)
        map.addOverLay(polygon)
      })
  
      map.setViewport(points.flat())
    } else if (points[0].length === 1) {
      const centerPoint = points[0][0]
  
      const circle = new window.T.Circle(centerPoint, 5000, {
        color: '#24D28F',
        weight: 2,
        opacity: 1,
        fillColor: '#24D28F',
        fillOpacity: 0.1,
        type
      })
  
      map.addOverLay(circle)
      map.centerAndZoom(centerPoint, 10.5)
    }
  }
  
  const addLine = async (lineData) => {
    if (!lineData || !lineData.length) return
  
    if (!map) {
      await initMap()
    }
  
    removeOverlaysByType('line')
  
    lineData.forEach((lineItem) => {
      const linePoints = lineItem.map((point) => {
        return new window.T.LngLat(point[0], point[1])
      })
  
      const line = new window.T.Polyline(linePoints, {
        color: '#24D28F',
        weight: 2,
        opacity: 1,
        type: 'line'
      })
  
      map.addOverLay(line)
    })
  
    if (lineData[0]?.[0]) {
      map.centerAndZoom(new window.T.LngLat(lineData[0][0][0], lineData[0][0][1]), 15)
    }
  }
  
  const getSelectFanToWinInfo = (label) => {
    if (!map) return
  
    const overlays = map.getOverlays() || []
  
    overlays.forEach((item) => {
      if (item.options?.info === label) {
        setWinInfo(item, item)
      }
    })
  }
  
  const controlShowHidden = ({ type, isShow }) => {
    if (!map || !type) return
  
    const overlays = map.getOverlays() || []
  
    overlays.forEach((item) => {
      if (item.options?.type === type) {
        isShow ? item.show() : item.hide()
      }
    })
  }
  
  const resizeMapView = () => {
    setTimeout(() => {
      map?.checkResize()
    }, 100)
  }
  
  const zoomMap = (zoomType) => {
    if (!map) return
  
    if (zoomType > 0) {
      map.zoomIn()
    } else if (zoomType < 0) {
      map.zoomOut()
    } else {
      map.setZoom(zoomValue)
    }
  }
  
  const eventHandlers = {
    uploadPoint: (data) => {
      data && addPolygon(data, 'point')
    },
  
    uploadFan: (data) => {
      data && addMarkerFan(data, 'fan')
    },
  
    uploadFan1: (data) => {
      data && addMarkerFan(data, 'fan1')
    },
  
    uploadTower: (data) => {
      data && addMarkerFan(data, 'tower')
    },
  
    uploadTower1: (data) => {
      data && addMarkerFan(data, 'tower1')
    },
  
    uploadSubStation: (data) => {
      data && addMarkerFan(data, 'subStation')
    },
  
    uploadBooster: (data) => {
      data && addMarkerFan(data.data, 'booster', data.key)
    },
  
    uploadFanPolygon: (data) => {
      data && addPolygon(data, 'fanPolygon')
    },
  
    uploadBoosterPolygon: (data) => {
      data && addPolygon(data.data, 'boosterPolygon', data.key)
    },
  
    uploadLine: (data) => {
      data && addLine(data)
    },
  
    setFanInfo: (label) => {
      label && getSelectFanToWinInfo(label)
    },
  
    updateShowHidden: ({ type, isShow }) => {
      controlShowHidden({ type, isShow })
    },
  
    uploadAvoid: ({ data, type, name }) => {
      console.log('避让区域数据：', data, type, name)
    }
  }
  
  const bindEventBus = () => {
    Object.keys(eventHandlers).forEach((eventName) => {
      eventBus.on(eventName, eventHandlers[eventName])
    })
  }
  
  const unBindEventBus = () => {
    Object.keys(eventHandlers).forEach((eventName) => {
      eventBus.off(eventName, eventHandlers[eventName])
    })
  }
  
  watch(
    () => props.mapType,
    () => {
      setMapLayers()
    }
  )
  
  watch(
    () => props.dataList,
    () => {
      renderProjectMarkers()
    },
    {
      deep: true,
      flush: 'sync'
    }
  )
  
  watch(
    () => props.selectedId,
    () => {
      showSelectedProjectWindow()
    }
  )
  
  onMounted(async () => {
    await initMap()
    bindEventBus()
    renderProjectMarkers()
    fitToProjectMarkers()
  })
  
  onBeforeUnmount(() => {
    unBindEventBus()
  
    clearProjectMarkers()
  
    if (map) {
      map.clearOverLays()
      map = null
    }
  })
  
  /**
   * 向地图添加图层，等同 map.addLayer。
   *
   * @param {object} layer 天地图图层（如 createHdImageryLayer()）
   * @returns {object|undefined} 已添加的图层
   */
  const addLayer = (layer) => {
    if (!map || !layer) return
    map.addLayer(layer)
    return layer
  }
  
  defineExpose({
    resizeMapView,
    zoomMap,
    renderProjectMarkers,
    fitToProjectMarkers,
    addMarkerFan,
    addPolygon,
    addLine,
    controlShowHidden,
    focusProject,
    addLayer
  })
  </script>
  
  <style scoped lang="scss">
  .tdMap-template {
    position: relative;
    width: 100%;
    height: 100%;
  }
  
  .tianditu-map {
    width: 100%;
    height: 100%;
  }
  
  :deep(.td-project-info-window) {
    min-width: 80px;
    padding: 2px 4px;
    color: #303133;
  }
  
  :deep(.td-project-info-title) {
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;
  }
  
  :deep(.info-win-template) {
    min-width: 120px;
    font-size: 14px;
    color: #303133;
  }
  </style>