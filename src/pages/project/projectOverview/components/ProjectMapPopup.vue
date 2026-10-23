<template>
  <div v-show="project" ref="popupRef" class="project-map-popup">
    <div class="popup-header">
      <div class="popup-title">
        <i class="title-mark"></i>
        <span class="title-text">{{ project?.projectName || '-' }}</span>
      </div>
      <span class="popup-status" :style="{ color: getStatusColor(project?.status) }">
        {{ getStatusText(project) }}
      </span>
    </div>

    <div class="popup-body">
      <div class="info-row">
        <span class="info-label">项目地址：</span>
        <span class="info-value">{{ project?.address || '-' }}</span>
      </div>
      <div class="info-row">
        <span class="info-label">项目周期：</span>
        <span class="info-value">{{ formatConstructionPeriod(project) }}</span>
      </div>
      <div class="info-row">
        <span class="info-label">负责人：</span>
        <span class="info-value">{{ project?.managerName || '-' }}</span>
      </div>
      <el-button
        v-if="canShowExtraActions(project?.status)"
        type="primary"
        class="view-btn"
        @click="handleView"
      >
        <el-icon>
          <svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path
              fill="currentColor"
              d="M4.00329 8.98932C4.05865 9.04468 4.14972 9.04468 4.20507 8.98932L6.02293 7.17146L7.56043 8.71075C7.61579 8.7661 7.70686 8.7661 7.76222 8.71075L11.8033 4.6661C11.8586 4.61075 11.8586 4.51968 11.8033 4.46432L11.1461 3.80718C11.1193 3.78059 11.083 3.76568 11.0453 3.76568C11.0075 3.76568 10.9712 3.78059 10.9444 3.80718L7.66222 7.09289L6.12472 5.5536C6.09787 5.52702 6.06161 5.5121 6.02382 5.5121C5.98604 5.5121 5.94978 5.52702 5.92293 5.5536L3.34614 8.13039C3.31956 8.15724 3.30464 8.1935 3.30464 8.23128C3.30464 8.26907 3.31956 8.30533 3.34614 8.33218L4.00329 8.98932Z"
            />
            <path
              fill="currentColor"
              d="M14.5714 1.28571H8.21429V0.142857C8.21429 0.0642857 8.15 0 8.07143 0H7.07143C6.99286 0 6.92857 0.0642857 6.92857 0.142857V1.28571H0.571429C0.255357 1.28571 0 1.54107 0 1.85714V11.1429C0 11.4589 0.255357 11.7143 0.571429 11.7143H6.93571V12.2857L3.99286 14.2161C3.97721 14.2262 3.96373 14.2394 3.9532 14.2548C3.94266 14.2702 3.93527 14.2875 3.93145 14.3057C3.92763 14.324 3.92746 14.3428 3.93095 14.3612C3.93444 14.3795 3.94152 14.3969 3.95179 14.4125L4.49286 15.2554V15.2571C4.53572 15.3232 4.625 15.3411 4.69107 15.2982L7.57143 13.4089L10.4518 15.2982C10.5179 15.3411 10.6071 15.3232 10.65 15.2571V15.2554L11.1911 14.4125C11.2114 14.3809 11.2185 14.3426 11.2108 14.3059C11.2031 14.2691 11.1813 14.2368 11.15 14.2161L8.21429 12.2911V11.7143H14.5714C14.8875 11.7143 15.1429 11.4589 15.1429 11.1429V1.85714C15.1429 1.54107 14.8875 1.28571 14.5714 1.28571ZM13.8571 10.4286H1.28571V2.57143H13.8571V10.4286Z"
            />
          </svg>
        </el-icon>
        <span>可视化分析</span>
      </el-button>
    </div>
  </div>
</template>

<script setup>
import { onActivated, onBeforeUnmount, onDeactivated, onMounted, ref } from 'vue'
import * as Cesium from 'cesium'
import { canShowExtraActions } from '@/composables/useProjectActions'
import { parseProjectLngLat } from '@/utils/cesiumProjectMarkerUtils'
import { formatConstructionPeriod } from '../../projectManage/projectFormat'
import { getStatusColor, getStatusText } from '../overviewFormat'

/** 定位针高 36；弹窗水平居中在针正上方，底部箭头高 9，箭头尖与针顶留 4 */
const PIN_HEIGHT = 36
const ARROW_HEIGHT = 9
const POPUP_GAP = 4

const props = defineProps({
  project: { type: Object, default: null },
  /** 返回当前 Cesium.Viewer，地图未就绪时返回 null */
  getViewer: { type: Function, required: true },
})

const emit = defineEmits(['action'])

const popupRef = ref(null)
let frameId = 0

/**
 * 计算项目点在弹窗定位父级中的像素坐标；点在地球背面或画布外时返回 null。
 *
 * @param {object} viewer - Cesium.Viewer
 * @param {{longitude: number, latitude: number}} lngLat - 项目经纬度
 * @param {HTMLElement} hostEl - 弹窗定位父级
 * @returns {{x: number, y: number, left: number, right: number}|null} 坐标及画布左右边界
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
  const offsetX = canvasRect.left - hostRect.left
  return {
    x: offsetX + pos.x,
    y: canvasRect.top - hostRect.top + pos.y,
    left: offsetX,
    right: offsetX + canvas.clientWidth,
  }
}

/**
 * 把弹窗水平居中放在定位针正上方，底部箭头对准项目点。
 *
 * @param {HTMLElement} el - 弹窗节点
 * @param {{x: number, y: number}} anchor - 项目点坐标
 * @returns {void}
 */
const placePopup = (el, anchor) => {
  const left = anchor.x - el.offsetWidth / 2
  const top = anchor.y - PIN_HEIGHT - POPUP_GAP - ARROW_HEIGHT - el.offsetHeight
  el.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`
  el.style.visibility = 'visible'
}

/**
 * 每帧同步弹窗位置，地图转动或缩放时跟随项目点。
 *
 * @returns {void}
 */
const syncPosition = () => {
  frameId = requestAnimationFrame(syncPosition)
  const el = popupRef.value
  if (!el || !props.project) return
  const viewer = props.getViewer()
  const lngLat = parseProjectLngLat(props.project)
  const anchor = viewer && lngLat && el.parentElement
    ? projectToHost(viewer, lngLat, el.parentElement)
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

/**
 * 点击可视化分析。
 *
 * @returns {void}
 */
const handleView = () => {
  emit('action', { type: 'view', row: props.project })
}

onMounted(startSync)
onActivated(startSync)
onDeactivated(stopSync)
onBeforeUnmount(stopSync)
</script>

<style scoped>
.project-map-popup {
  position: absolute;
  left: 0;
  top: 0;
  z-index: 15;
  width: 410px;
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
.project-map-popup::after {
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

.info-row {
  display: flex;
  gap: 4px;
  font-size: 14px;
  line-height: 20px;
  opacity: 0.8;
}

.info-label {
  color: #525a64;
  white-space: nowrap;
}

.info-value {
  color: #081422;
  word-break: break-all;
}

.view-btn {
  height: 32px;
  padding: 0 16px;
  border-radius: 3px;
  --el-button-bg-color: #0052d9;
  --el-button-border-color: #0052d9;
}

.view-btn :deep(> span) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 16px;
  line-height: 16px;
}

.view-btn :deep(.el-icon) {
  width: 16px;
  height: 16px;
  margin: 0;
  font-size: 16px;
}

.view-btn :deep(.el-icon + span) {
  margin-left: 0;
}
</style>
