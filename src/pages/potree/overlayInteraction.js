/**
 * 点云叠加层交互：投影、锚点、拖拽阈值点击、测量弹框跟踪。
 */

import { ref } from 'vue'
import * as THREE from 'three'

const DRAG_THRESHOLD_PX = 5

/**
 * 计算折线 / 多边形顶点的三维质心。
 *
 * @param {Array<Array<number>>} coords - [x, y, z] 顶点列表
 * @returns {THREE.Vector3} 质心
 */
function calcCentroid3D(coords) {
  let x = 0
  let y = 0
  let z = 0
  for (const [cx, cy, cz] of coords) {
    x += cx
    y += cy
    z += cz
  }
  return new THREE.Vector3(
    x / coords.length,
    y / coords.length,
    z / coords.length,
  )
}

/**
 * 把世界坐标投影到画布像素。
 *
 * @param {THREE.Vector3} v3 - 世界坐标
 * @param {object} cam - Three 相机
 * @param {number} w - 画布宽度
 * @param {number} h - 画布高度
 * @returns {{x: number, y: number, behind: boolean}} 像素坐标与是否在相机背后
 */
export function project(v3, cam, w, h) {
  const p = v3.clone().project(cam)
  return {
    x: (p.x + 1) * 0.5 * w,
    y: (1 - p.y) * 0.5 * h,
    behind: p.z > 1,
  }
}

/**
 * 取 Viewer 当前相机并刷新世界矩阵。
 *
 * @param {object|null|undefined} viewer - Potree Viewer
 * @returns {object|null} 相机
 */
export function getActiveCamera(viewer) {
  const cam = viewer?.scene?.getActiveCamera?.() ?? viewer?.scene?.camera
  if (!cam) return null
  cam.updateMatrixWorld(true)
  return cam
}

/**
 * LineString 取首点与中点的中点作为锚点。
 *
 * @param {Array<Array<number>>} coords - 线坐标
 * @returns {THREE.Vector3} 锚点
 */
function lineStringCenter(coords) {
  const mid = Math.floor(coords.length / 2)
  return new THREE.Vector3(
    (coords[0][0] + coords[mid][0]) / 2,
    (coords[0][1] + coords[mid][1]) / 2,
    ((coords[0][2] ?? 0) + (coords[mid][2] ?? 0)) / 2,
  )
}

/**
 * MultiPoint 取各点均值。
 *
 * @param {Array<Array<number>>} coords - 点坐标
 * @returns {THREE.Vector3} 中心
 */
function multiPointCenter(coords) {
  let x = 0
  let y = 0
  let z = 0
  for (const [px, py, pz] of coords) {
    x += px
    y += py
    z += pz ?? 0
  }
  return new THREE.Vector3(
    x / coords.length,
    y / coords.length,
    z / coords.length,
  )
}

/**
 * GeoJSON feature 的三维锚点，用于弹框跟踪。
 *
 * @param {object} feature - GeoJSON Feature
 * @returns {THREE.Vector3|null} 世界坐标，无法计算时为 null
 */
export function computeFeatureCenter(feature) {
  const geom = feature?.geometry
  const coords = geom?.coordinates
  if (!coords) return null
  if (geom.type === 'Point') {
    const [x, y, z] = coords
    return new THREE.Vector3(x, y, z ?? 0)
  }
  if (geom.type === 'LineString') return lineStringCenter(coords)
  if (geom.type === 'MultiPoint') return multiPointCenter(coords)
  if (geom.type === 'Polygon') return calcCentroid3D(coords[0])
  return null
}

/**
 * 在屏幕上找距离点击最近的三维锚点。
 *
 * @param {Array<THREE.Vector3|null>} centers - 候选锚点
 * @param {number} clickX - 点击 clientX
 * @param {number} clickY - 点击 clientY
 * @param {object} cam - Three 相机
 * @param {DOMRect} rect - 画布矩形
 * @returns {THREE.Vector3|null} 最近锚点
 */
export function findNearestCenter(centers, clickX, clickY, cam, rect) {
  let best = null
  let bestDist = Infinity
  for (const center of centers) {
    if (!center) continue
    const p = project(center, cam, rect.width, rect.height)
    if (p.behind) continue
    const dx = (rect.left + p.x) - clickX
    const dy = (rect.top + p.y) - clickY
    const d = dx * dx + dy * dy
    if (d < bestDist) {
      bestDist = d
      best = center
    }
  }
  return best
}

/**
 * 记录按下位置，供点击时判断是否拖拽。
 *
 * @param {{downX: number, downY: number}} state - 点击状态
 * @param {MouseEvent} event - 鼠标按下
 * @returns {void}
 */
function handleOverlayPointerDown(state, event) {
  state.downX = event.clientX
  state.downY = event.clientY
}

/**
 * 非拖拽点击时做命中测试。
 *
 * @param {object} state - 点击状态
 * @param {HTMLElement} state.gl - 渲染画布
 * @param {object} state.options - bindOverlayClick 配置
 * @param {number} state.downX - 按下 clientX
 * @param {number} state.downY - 按下 clientY
 * @param {MouseEvent} event - 鼠标点击
 * @returns {void}
 */
function handleOverlayClick(state, event) {
  const { options, gl, downX, downY } = state
  const dragThreshold = options.dragThreshold ?? DRAG_THRESHOLD_PX
  const dx = event.clientX - downX
  const dy = event.clientY - downY
  if (Math.hypot(dx, dy) > dragThreshold) return
  const viewer = options.getViewer?.() ?? null
  if (viewer?.__measuringActive) return
  const cam = getActiveCamera(viewer)
  if (options.requireCamera && !cam) return
  const rect = gl.getBoundingClientRect()
  const ctx = { cam, rect, downX, downY, viewer }
  const hit = options.hitTest(event, ctx)
  if (hit) options.onHit(hit, event, ctx)
  else options.onMiss?.()
}

/**
 * 绑定画布「按下后位移不超过阈值才算点击」，用于点选叠加物。
 *
 * @param {HTMLElement} gl - 渲染画布
 * @param {object} options - 点击配置
 * @param {() => object|null|undefined} [options.getViewer] - 取 Viewer
 * @param {function} options.hitTest - (event, ctx) => 命中结果
 * @param {function} options.onHit - (hit, event, ctx) => void
 * @param {function} [options.onMiss] - 未命中时回调
 * @param {boolean} [options.requireCamera] - 无相机时直接忽略本次点击
 * @param {number} [options.dragThreshold] - 拖拽阈值像素，默认 5
 * @returns {{unbind: function(): void}} 解绑句柄
 */
export function bindOverlayClick(gl, options) {
  const state = { gl, options, downX: 0, downY: 0 }
  const onDown = (event) => handleOverlayPointerDown(state, event)
  const onClick = (event) => handleOverlayClick(state, event)
  gl.addEventListener('mousedown', onDown)
  gl.addEventListener('click', onClick)
  return {
    /**
     * 移除画布上的按下 / 点击监听。
     *
     * @returns {void}
     */
    unbind() {
      gl.removeEventListener('mousedown', onDown)
      gl.removeEventListener('click', onClick)
    },
  }
}

/**
 * 停止测量弹框 rAF 跟踪。
 *
 * @param {{animId: number|null}} state - 跟踪状态
 * @returns {void}
 */
function stopPopupTracking(state) {
  if (state.animId == null) return
  cancelAnimationFrame(state.animId)
  state.animId = null
}

/**
 * 把弹框锚点投影到屏幕；返回是否应继续 rAF。
 *
 * @param {() => object|null|undefined} getViewer - 取 Viewer
 * @param {import('vue').Ref<object>} measurePopup - 弹框状态
 * @param {THREE.Vector3|null} popupCenter - 世界坐标
 * @returns {boolean} 应继续跟踪时为 true
 */
function syncPopupScreenPosition(getViewer, measurePopup, popupCenter) {
  const viewer = getViewer()
  if (!viewer || !measurePopup.value.visible || !popupCenter) return false
  const cam = getActiveCamera(viewer)
  if (!cam) return false
  const gl = viewer.renderer.domElement
  const r = gl.getBoundingClientRect()
  const p = project(popupCenter, cam, r.width, r.height)
  if (!p.behind) {
    measurePopup.value.x = r.left + p.x
    measurePopup.value.y = r.top + p.y
  }
  return true
}

/**
 * 跟随世界坐标刷新弹框屏幕位置。
 *
 * @param {() => object|null|undefined} getViewer - 取 Viewer
 * @param {import('vue').Ref<object>} measurePopup - 弹框状态
 * @param {{popupCenter: THREE.Vector3|null, animId: number|null}} state - 跟踪状态
 * @param {THREE.Vector3} worldPos - 世界坐标
 * @returns {void}
 */
function startPopupTracking(getViewer, measurePopup, state, worldPos) {
  state.popupCenter = worldPos
  stopPopupTracking(state)
  /**
   * 单帧更新弹框屏幕位置并预约下一帧。
   *
   * @returns {void}
   */
  const tick = () => {
    const ok = syncPopupScreenPosition(
      getViewer,
      measurePopup,
      state.popupCenter,
    )
    if (!ok) return
    state.animId = requestAnimationFrame(tick)
  }
  state.animId = requestAnimationFrame(tick)
}

/**
 * 关闭弹框并停止跟踪。
 *
 * @param {import('vue').Ref<object>} measurePopup - 弹框状态
 * @param {{popupCenter: THREE.Vector3|null, animId: number|null}} state - 跟踪状态
 * @returns {void}
 */
function closeMeasurePopup(measurePopup, state) {
  measurePopup.value.visible = false
  stopPopupTracking(state)
  state.popupCenter = null
}

/**
 * 创建测量弹框状态与屏幕跟踪。
 *
 * @param {() => object|null|undefined} getViewer - 取 Potree Viewer
 * @returns {object} 弹框 API
 */
export function createMeasurePopupTracker(getViewer) {
  const measurePopup = ref({
    visible: false,
    x: 0,
    y: 0,
    indicator: '',
    stats: null,
    feature: null,
    placement: 'anchor',
    sampleName: '',
  })
  const state = { popupCenter: null, animId: null }

  return {
    measurePopup,
    startTracking: (worldPos) =>
      startPopupTracking(getViewer, measurePopup, state, worldPos),
    stopTracking: () => stopPopupTracking(state),
    close: () => closeMeasurePopup(measurePopup, state),
  }
}
