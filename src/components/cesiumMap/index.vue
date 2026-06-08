<template>
    <div class="cesium-map-wrap" :style="{ height: mapHeight }">
      <div ref="cesiumRef" class="cesium-container"></div>
      <slot></slot>
    </div>
  </template>
  
  <script setup>
  import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
  import { useRouter } from 'vue-router'
  import * as Cesium from 'cesium'
  import 'cesium/Build/Cesium/Widgets/widgets.css'
  
  const props = defineProps({
    height:                 { type: [Number, String], default: '100%' },
    mapType:                { type: String, default: 'normal' },
    center:                 { type: Array, default: () => [104.40769, 37.19945] },
    zoom:                   { type: Number, default: 5 },
    dataList:               { type: Array, default: () => [] },
    showProjectInfoWindow:  { type: Boolean, default: true },
    autoFitProjectView:     { type: Boolean, default: true },
  })
  
  const emit = defineEmits(['map-ready', 'project-marker-click'])
  
  const router = useRouter()
  const cesiumRef = ref(null)
  
  const mapHeight = computed(() =>
    typeof props.height === 'number' ? `${props.height}px` : props.height
  )
  
  let viewer = null
  let projectEntities = []
  
  // 状态 → 标记颜色映射
  const statusColorMap = {
    COMPLETED:   Cesium.Color.fromCssColorString('#67C23A'),
    IN_PROGRESS: Cesium.Color.fromCssColorString('#409EFF'),
    SUSPENDED:   Cesium.Color.fromCssColorString('#E6A23C'),
    PENDING:     Cesium.Color.fromCssColorString('#909399'),
  }
  
  const initMap = () => {
    Cesium.Ion.defaultAccessToken = import.meta.env.VITE_CESIUM_TOKEN
  
    viewer = new Cesium.Viewer(cesiumRef.value, {
      // 关闭默认 UI 控件
      animation:              false,
      baseLayerPicker:        false,
      fullscreenButton:       false,
      geocoder:               false,
      homeButton:             false,
      infoBox:                false,
      sceneModePicker:        false,
      selectionIndicator:     false,
      timeline:               false,
      navigationHelpButton:   false,
      // 使用天地图底图
      imageryProvider: new Cesium.WebMapTileServiceImageryProvider({
        url: `https://t0.tianditu.gov.cn/${props.mapType === 'satellite' ? 'img' : 'vec'}_w/wmts?tk=${import.meta.env.VITE_TIANDITU_KEY}`,
        layer:              props.mapType === 'satellite' ? 'img' : 'vec',
        style:              'default',
        tileMatrixSetID:    'w',
        format:             'tiles',
        maximumLevel:       18,
      }),
    })
  
    // 叠加天地图注记层
    viewer.imageryLayers.addImageryProvider(
      new Cesium.WebMapTileServiceImageryProvider({
        url: `https://t0.tianditu.gov.cn/${props.mapType === 'satellite' ? 'cia' : 'cva'}_w/wmts?tk=${import.meta.env.VITE_TIANDITU_KEY}`,
        layer:           props.mapType === 'satellite' ? 'cia' : 'cva',
        style:           'default',
        tileMatrixSetID: 'w',
        format:          'tiles',
        maximumLevel:    18,
      })
    )
  
    // 定位到中国中心
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(props.center[0], props.center[1], 5000000),
      duration: 0,
    })
  
    // 点击事件
    const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas)
    handler.setInputAction((click) => {
      const picked = viewer.scene.pick(click.position)
      if (Cesium.defined(picked) && picked.id?.properties?.isProjectMarker?.getValue()) {
        const data = picked.id.properties.rawData.getValue()
        emit('project-marker-click', { type: 'click', data })
        if (props.showProjectInfoWindow) {
          showInfoCard(data, click.position)
        }
      }
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK)
  
    emit('map-ready', viewer)
  }
  
  // ─── 项目标记点 ─────────────────────────────────────────────
  const clearProjectEntities = () => {
    projectEntities.forEach(e => viewer?.entities.remove(e))
    projectEntities = []
  }
  
  const renderProjectMarkers = () => {
    if (!viewer) return
    clearProjectEntities()
    if (!props.dataList?.length) return
  
    const positions = []
  
    props.dataList.forEach(item => {
      if (!item.latitude || !item.longitude) return
  
      const color = statusColorMap[item.status] ?? Cesium.Color.GREEN
  
      const entity = viewer.entities.add({
        position: Cesium.Cartesian3.fromDegrees(item.longitude, item.latitude),
        billboard: {
          image: createPinSvg(color),
          width: 32,
          height: 32,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
        properties: {
          isProjectMarker: true,
          rawData: item,
        },
      })
  
      projectEntities.push(entity)
      positions.push(Cesium.Cartesian3.fromDegrees(item.longitude, item.latitude))
    })
  
    if (!props.autoFitProjectView || !positions.length) return
  
    if (positions.length === 1) {
      viewer.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(
          props.dataList[0].longitude,
          props.dataList[0].latitude,
          500000
        ),
        duration: 1,
      })
    } else {
      viewer.flyTo(viewer.entities)
    }
  }
  
  // 用 SVG 生成定位图标（颜色动态）
  const createPinSvg = (color) => {
    const hex = color.toCssHexString()
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
        <path d="M16 2C10.477 2 6 6.477 6 12c0 7 10 18 10 18s10-11 10-18c0-5.523-4.477-10-10-10z"
          fill="${hex}" stroke="white" stroke-width="1.5"/>
        <circle cx="16" cy="12" r="4" fill="white"/>
      </svg>`
    return 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)))
  }
  
  // ─── 弹窗（用 HTML overlay 模拟）──────────────────────────────
  let infoCardEl = null
  
  const showInfoCard = (data, screenPos) => {
    removeInfoCard()
    const el = document.createElement('div')
    el.className = 'cesium-info-card'
    el.innerHTML = `
      <div class="cic-title">${data.projectName || '-'}</div>
      <div class="cic-row">${data.address || '-'}</div>
      <div class="cic-row">状态：${data.statusDesc || '-'}</div>
      <div class="cic-row">负责人：${data.managerName || '-'}</div>
      <div class="cic-actions">
        <button class="cic-btn cic-btn-primary" data-action="view">可视化查看</button>
      </div>
      <div class="cic-close">×</div>
    `
    el.style.left = `${screenPos.x + 12}px`
    el.style.top  = `${screenPos.y - 80}px`
  
    el.querySelector('[data-action="view"]').onclick = () => {
      router.push({ path: '/projectInfo', query: { projectId: data.id } })
    }
    el.querySelector('.cic-close').onclick = removeInfoCard
  
    cesiumRef.value.appendChild(el)
    infoCardEl = el
  }
  
  const removeInfoCard = () => {
    if (infoCardEl) {
      infoCardEl.remove()
      infoCardEl = null
    }
  }
  
  // ─── 其他方法（对外暴露，保持和 TdMap 接口一致）────────────────
  const resizeMapView = () => viewer?.resize()
  
  const addMarkerFan = (markerData, type = 'fan') => {
    // 可按需实现，结构同 TdMap
    console.log('addMarkerFan', type, markerData)
  }
  
  const addPolygon = (pointData) => {
    // 可按需实现
    console.log('addPolygon', pointData)
  }
  
  const controlShowHidden = ({ type, isShow }) => {
    viewer?.entities.values
      .filter(e => e.properties?.markerType?.getValue() === type)
      .forEach(e => { e.show = isShow })
  }
  
  watch(() => props.dataList, renderProjectMarkers, { deep: true })
  
  onMounted(initMap)
  
  onBeforeUnmount(() => {
    removeInfoCard()
    if (viewer) {
      viewer.destroy()
      viewer = null
    }
  })
  
  defineExpose({ resizeMapView, addMarkerFan, addPolygon, controlShowHidden, renderProjectMarkers })
  </script>
  
  <style scoped>
  .cesium-map-wrap {
    position: relative;
    width: 100%;
  }
  .cesium-container {
    width: 100%;
    height: 100%;
  }
  </style>
  
  <style>
  /* 弹窗样式（非 scoped，因为动态插入） */
  .cesium-info-card {
    position: absolute;
    z-index: 999;
    min-width: 220px;
    background: #fff;
    border-radius: 8px;
    padding: 14px;
    box-shadow: 0 4px 16px rgba(0,0,0,0.18);
    pointer-events: all;
  }
  .cic-title  { font-size: 15px; font-weight: 600; margin-bottom: 8px; }
  .cic-row    { font-size: 13px; color: #606266; margin-bottom: 4px; }
  .cic-actions{ margin-top: 10px; display: flex; gap: 8px; }
  .cic-btn    { height: 26px; padding: 0 10px; border-radius: 4px; border: 1px solid #dcdfe6; background: #fff; font-size: 12px; cursor: pointer; }
  .cic-btn-primary { background: #409eff; border-color: #409eff; color: #fff; }
  .cic-close  { position: absolute; top: 8px; right: 10px; cursor: pointer; font-size: 16px; color: #909399; }
  </style>