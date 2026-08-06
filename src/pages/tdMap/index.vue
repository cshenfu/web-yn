<template>
    <div class="tdMap-template" :style="{ height: mapHeight }">
      <div ref="mapRef" class="tianditu-map"></div>
      <slot></slot>
    </div>
  </template>
  
  <script setup>
  import { ref, computed, onMounted, onBeforeUnmount, nextTick, watch } from 'vue'
  import { useRouter } from 'vue-router'
  import eventBus from '@/utils/eventBus'
  import { tdKeyList } from '@/assets/js/static'
  
  import iconFan from '@/assets/img/mapIcon/fengji.png'
  import iconFan1 from '@/assets/img/mapIcon/fan.png'
  import iconBooster from '@/assets/img/mapIcon/shengyazhan.png'
  import iconTower from '@/assets/img/mapIcon/cefengta.png'
  import iconTower1 from '@/assets/img/mapIcon/zhongchidu.png'
  import iconSubStation from '@/assets/img/mapIcon/jieruzhan.png'
  
  import iconProjectNormal from '@/assets/img/mapIcon/dingwei-g.png'
  import iconProjectWarning from '@/assets/img/mapIcon/dingwei-b.png'
  import iconProjectError from '@/assets/img/mapIcon/dingwei-y.png'
  
  const props = defineProps({
    height: {
      type: [Number, String],
      default: '100%'
    },
  
    // normal：电子地图，satellite：影像地图
    mapType: {
      type: String,
      default: 'normal'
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
    }
  })
  
  const emit = defineEmits(['map-ready', 'project-marker-click', 'marker-click'])
  
  const router = useRouter()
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
  
  const buttonConfigs = [
    {
      text: '可视化查看',
      type: 'primary',
      alwaysEnabled: true
    },
    {
      text: '报告预览',
      type: 'default',
      alwaysEnabled: false
    },
    {
      text: '报告下载',
      type: 'default',
      alwaysEnabled: false
    }
  ]
  
  const getMapLayerConfig = () => {
    const layerMap = {
      normal: {
        baseLayer: 'vec',
        labelLayer: 'cva'
      },
      satellite: {
        baseLayer: 'img',
        labelLayer: 'cia'
      }
    }
  
    return layerMap[props.mapType] || layerMap.normal
  }
  
  const createTileLayer = (layerName) => {
    const url = `https://t0.tianditu.gov.cn/${layerName}_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layerName}&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&tk=${tdKey}`
  
    return new window.T.TileLayer(url, {
      minZoom: 1,
      maxZoom: 18
    })
  }
  
  const setMapLayers = () => {
    if (!map) return
  
    baseLayers.forEach((layer) => {
      map.removeLayer(layer)
    })
  
    baseLayers = []
  
    const config = getMapLayerConfig()
  
    const baseLayer = createTileLayer(config.baseLayer)
    const labelLayer = createTileLayer(config.labelLayer)
  
    map.addLayer(baseLayer)
    map.addLayer(labelLayer)
  
    baseLayers = [baseLayer, labelLayer]
  }
  
  const initMap = async () => {
    await nextTick()
  
    if (!window.T) {
      console.error('天地图 JS API 未加载')
      return
    }
  
    if (!mapRef.value) return
  
    map = new window.T.Map(mapRef.value, {
      maxZoom: 18,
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
  
  const getProjectStatusText = (status) => {
    const statusMap = {
      7: '正常',
      4: '预警',
      3: '异常'
    }
  
    return statusMap[status] || '未知'
  }
  
  const getProjectMarkerIcon = (status) => {
    const iconConfigMap = {
      7: {
        iconUrl: iconProjectNormal,
        iconSize: new window.T.Point(32, 32),
        iconAnchor: new window.T.Point(16, 32)
      },
      4: {
        iconUrl: iconProjectWarning,
        iconSize: new window.T.Point(32, 32),
        iconAnchor: new window.T.Point(16, 32)
      },
      3: {
        iconUrl: iconProjectError,
        iconSize: new window.T.Point(32, 32),
        iconAnchor: new window.T.Point(16, 32)
      }
    }
  
    return new window.T.Icon(iconConfigMap[status] || iconConfigMap[7])
  }
  
  const clearProjectMarkers = () => {
    if (!map) return
  
    projectMarkers.forEach((marker) => {
      map.removeOverLay(marker)
    })
  
    projectMarkers = []
  }
  
  const createProjectInfoWindowContent = (data) => {
    const isAllowReportOperate = data.projectStatus === 7
  
    const buttonsHtml = buttonConfigs
      .map((btn) => {
        const isEnabled = btn.alwaysEnabled || isAllowReportOperate
  
        return `
          <button
            class="td-project-marker-btn td-project-marker-btn-${btn.type} ${!isEnabled ? 'disabled' : ''}"
            data-action="${btn.text}"
            data-project-id="${data.projectId}"
            ${!isEnabled ? 'disabled title="仅正常状态可操作"' : ''}
          >
            ${btn.text}
          </button>
        `
      })
      .join('')
  
    return `
      <div class="td-project-info-window">
        <div class="td-project-info-title">${data.projectName || '-'}</div>
        <div class="td-project-info-address">${data.addressDetail || '-'}</div>
        <div class="td-project-info-status">状态：${getProjectStatusText(data.projectStatus)}</div>
        <div class="td-project-info-buttons">${buttonsHtml}</div>
      </div>
    `
  }
  
  const bindProjectInfoWindowEvents = (item) => {
    setTimeout(() => {
      const buttons = document.querySelectorAll('.td-project-marker-btn')
  
      buttons.forEach((button) => {
        button.onclick = (event) => {
          event.stopPropagation()
  
          if (button.disabled) return
  
          const action = button.dataset.action
  
          if (action === '可视化查看') {
            router.push({
              path: '/projectInfo',
              query: {
                projectId: item.projectId
              }
            })
            return
          }
  
          if (action === '报告预览') {
            router.push(`/report/preview/${item.projectId}`)
            return
          }
  
          if (action === '报告下载') {
            emit('project-marker-click', {
              type: 'download',
              data: item
            })
          }
        }
      })
    }, 0)
  }
  
  const renderProjectMarkers = () => {
    if (!map) return
  
    clearProjectMarkers()
  
    if (!props.dataList || !props.dataList.length) return
  
    const points = []
  
    props.dataList.forEach((item) => {
      if (!item.latLngCenter) return
  
      try {
        const [latStr, lngStr] = item.latLngCenter.split(',')
        const latitude = Number(latStr)
        const longitude = Number(lngStr)
  
        if (!latitude || !longitude) return
  
        const point = new window.T.LngLat(longitude, latitude)
        const icon = getProjectMarkerIcon(item.projectStatus)
  
        const marker = new window.T.Marker(point, {
          icon,
          type: 'projectMarker',
          rawData: item
        })
  
        const infoWindow = new window.T.InfoWindow(createProjectInfoWindowContent(item), {
          offset: new window.T.Point(0, -32),
          autoPan: true
        })
  
        marker.addEventListener('click', function () {
          emit('project-marker-click', {
            type: 'click',
            data: item
          })
  
          if (props.showProjectInfoWindow) {
            this.openInfoWindow(infoWindow)
            bindProjectInfoWindowEvents(item)
          }
        })
  
        map.addOverLay(marker)
        projectMarkers.push(marker)
        points.push(point)
      } catch (error) {
        console.warn('项目点位添加失败：', item, error)
      }
    })
  
    if (props.autoFitProjectView && points.length === 1) {
      map.centerAndZoom(points[0], 10)
    } else if (props.autoFitProjectView && points.length > 1) {
      map.setViewport(points)
    }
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
      deep: true
    }
  )
  
  onMounted(async () => {
    await initMap()
    bindEventBus()
    renderProjectMarkers()
  })
  
  onBeforeUnmount(() => {
    unBindEventBus()
  
    clearProjectMarkers()
  
    if (map) {
      map.clearOverLays()
      map = null
    }
  })
  
  defineExpose({
    resizeMapView,
    zoomMap,
    renderProjectMarkers,
    addMarkerFan,
    addPolygon,
    addLine,
    controlShowHidden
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
    min-width: 220px;
    padding: 4px;
    color: #303133;
  }
  
  :deep(.td-project-info-title) {
    font-size: 15px;
    font-weight: 600;
    margin-bottom: 8px;
  }
  
  :deep(.td-project-info-address) {
    font-size: 13px;
    color: #606266;
    margin-bottom: 6px;
  }
  
  :deep(.td-project-info-status) {
    font-size: 13px;
    color: #606266;
    margin-bottom: 10px;
  }
  
  :deep(.td-project-info-buttons) {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }
  
  :deep(.td-project-marker-btn) {
    height: 26px;
    padding: 0 8px;
    border-radius: 4px;
    border: 1px solid #dcdfe6;
    background: #fff;
    color: #606266;
    font-size: 12px;
    cursor: pointer;
  }
  
  :deep(.td-project-marker-btn-primary) {
    border-color: #409eff;
    background: #409eff;
    color: #fff;
  }
  
  :deep(.td-project-marker-btn.disabled) {
    cursor: not-allowed;
    opacity: 0.5;
  }
  
  :deep(.info-win-template) {
    min-width: 120px;
    font-size: 14px;
    color: #303133;
  }
  </style>