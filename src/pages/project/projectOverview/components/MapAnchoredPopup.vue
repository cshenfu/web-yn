<template>
  <div
    v-show="lngLat"
    ref="popupRef"
    class="map-anchored-popup"
    :style="{ width }"
  >
    <div class="popup-header">
      <div class="popup-title">
        <i class="title-mark"></i>
        <span class="title-text">{{ title || '-' }}</span>
      </div>
      <span v-if="statusText" class="popup-status" :style="{ color: statusColor }">
        {{ statusText }}
      </span>
    </div>

    <div class="popup-body">
      <slot></slot>
    </div>
  </div>
</template>

<script setup>
/**
 * 项目总览地图气泡窗外壳：标题栏 + 内容区，底部箭头逐帧跟随锚点经纬度。
 */
import { onActivated, onBeforeUnmount, onDeactivated, onMounted, ref } from 'vue'
import * as Cesium from 'cesium'

/** 底部箭头高 9，箭头尖与锚点之间留 4 */
const ARROW_HEIGHT = 9
const POPUP_GAP = 4

const props = defineProps({
  /** 锚点经纬度，为 null 时隐藏 */
  lngLat: { type: Object, default: null },
  /** 返回当前 Cesium.Viewer，地图未就绪时返回 null */
  getViewer: { type: Function, required: true },
  /** 锚点上方需要让出的像素高度（如定位针高度） */
  anchorOffset: { type: Number, default: 0 },
  width: { type: String, default: '410px' },
  title: { type: String, default: '' },
  statusText: { type: String, default: '' },
  statusColor: { type: String, default: '' },
})

const popupRef = ref(null)
let frameId = 0

/**
 * 计算锚点在弹窗定位父级中的像素坐标；点在地球背面或画布外时返回 null。
 *
 * @param {object} viewer - Cesium.Viewer
 * @param {{longitude: number, latitude: number}} lngLat - 锚点经纬度
 * @param {HTMLElement} hostEl - 弹窗定位父级
 * @returns {{x: number, y: number}|null} 锚点坐标
 */
const projectToHost = (viewer, lngLat, hostEl) => {
  const point = Cesium.Cartesian3.fromDegrees(lngLat.longitude, lngLat.latitude)
  const occluder = new Cesium.EllipsoidalOccluder(
    Cesium.Ellipsoid.WGS84,
    viewer.camera.positionWC,
  )
  if (!occluder.isPointVisible(point)) return null
  const pos = viewer.scene.cartesianToCanvasCoordinates(point)
  const canvas = viewer.scene.canvas
  if (!pos || pos.x < 0 || pos.y < 0) return null
  if (pos.x > canvas.clientWidth || pos.y > canvas.clientHeight) return null
  const canvasRect = canvas.getBoundingClientRect()
  const hostRect = hostEl.getBoundingClientRect()
  return {
    x: canvasRect.left - hostRect.left + pos.x,
    y: canvasRect.top - hostRect.top + pos.y,
  }
}

/**
 * 把弹窗水平居中放在锚点正上方，底部箭头对准锚点。
 *
 * @param {HTMLElement} el - 弹窗节点
 * @param {{x: number, y: number}} anchor - 锚点坐标
 * @returns {void}
 */
const placePopup = (el, anchor) => {
  if (window.matchMedia('(max-width: 768px)').matches) {
    el.style.transform = 'none'
    el.style.visibility = 'visible'
    return
  }
  const left = anchor.x - el.offsetWidth / 2
  const top = anchor.y - props.anchorOffset - POPUP_GAP - ARROW_HEIGHT - el.offsetHeight
  el.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`
  el.style.visibility = 'visible'
}

/**
 * 每帧同步弹窗位置，地图转动或缩放时跟随锚点。
 *
 * @returns {void}
 */
const syncPosition = () => {
  frameId = requestAnimationFrame(syncPosition)
  const el = popupRef.value
  if (!el || !props.lngLat) return
  if (window.matchMedia('(max-width: 768px)').matches) {
    el.style.transform = 'none'
    el.style.visibility = 'visible'
    return
  }
  const viewer = props.getViewer()
  const anchor = viewer && el.parentElement
    ? projectToHost(viewer, props.lngLat, el.parentElement)
    : null
  if (!anchor) {
    el.style.visibility = 'hidden'
    return
  }
  placePopup(el, anchor)
}

/**
 * 开始逐帧跟随。
 *
 * @returns {void}
 */
const startSync = () => {
  stopSync()
  frameId = requestAnimationFrame(syncPosition)
}

/**
 * 停止逐帧跟随。
 *
 * @returns {void}
 */
const stopSync = () => {
  if (frameId) cancelAnimationFrame(frameId)
  frameId = 0
}

onMounted(startSync)
onActivated(startSync)
onDeactivated(stopSync)
onBeforeUnmount(stopSync)
</script>

<style scoped>
.map-anchored-popup {
  position: absolute;
  left: 0;
  top: 0;
  z-index: 15;
  visibility: hidden;
  pointer-events: auto;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.82);
  backdrop-filter: blur(3.5px);
  box-shadow: 0 3px 6px -4px rgba(0, 0, 0, 0.12), 0 9px 28px 8px rgba(0, 0, 0, 0.05),
    0 6px 16px rgba(0, 0, 0, 0.08);
  font-family: 'PingFang SC', sans-serif;
}

/* 用三角而非旋转方块，避免半透明背景与弹窗重叠处颜色加深 */
.map-anchored-popup::after {
  position: absolute;
  bottom: -9px;
  left: 50%;
  width: 0;
  height: 0;
  border-top: 9px solid rgba(255, 255, 255, 0.82);
  border-right: 8px solid transparent;
  border-left: 8px solid transparent;
  content: '';
  transform: translateX(-50%);
}

.popup-header {
  border-radius: 6px 6px 0 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  height: 36px;
  padding: 5px 9px;
  box-sizing: border-box;
  background: linear-gradient(270deg, rgba(9, 86, 248, 0) 0%, rgba(9, 86, 248, 0.15) 100%);
}

.popup-title {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
}

.title-mark {
  width: 0;
  height: 0;
  margin-left: 4px;
  border-top: 5px solid transparent;
  border-bottom: 5px solid transparent;
  border-left: 7px solid #0051fc;
  flex-shrink: 0;
}

.title-text {
  font-size: 16px;
  line-height: 22px;
  color: #00173a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.popup-status {
  padding: 0 8px;
  font-size: 14px;
  line-height: 20px;
  white-space: nowrap;
  flex-shrink: 0;
}

.popup-body {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 16px;
  padding: 24px;
}

.popup-body :deep(.info-row) {
  display: flex;
  gap: 4px;
  font-size: 14px;
  line-height: 20px;
  opacity: 0.8;
}

.popup-body :deep(.info-label) {
  color: #525a64;
  white-space: nowrap;
}

.popup-body :deep(.info-value) {
  color: #081422;
  word-break: break-all;
}

.popup-body :deep(.view-btn) {
  height: 32px;
  padding: 0 16px;
  border-radius: 3px;
  --el-button-bg-color: #0052d9;
  --el-button-border-color: #0052d9;
}

.popup-body :deep(.view-btn > span) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 16px;
  line-height: 16px;
}

.popup-body :deep(.view-btn .el-icon) {
  width: 16px;
  height: 16px;
  margin: 0;
  font-size: 16px;
}

.popup-body :deep(.view-btn .el-icon + span) {
  margin-left: 0;
}

@media (max-width: 768px) {
  .map-anchored-popup {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    top: auto;
    z-index: 30;
    width: 100% !important;
    border-radius: 16px 16px 0 0;
    transform: none !important;
  }

  .map-anchored-popup::after {
    display: none;
  }

  .popup-body :deep(.view-btn) {
    width: 100%;
    height: 40px;
  }
}
</style>
