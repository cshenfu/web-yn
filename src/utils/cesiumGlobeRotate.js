/**
 * 地球自转循环：独立 setInterval，不依赖 Cesium 是否连续渲染。
 * 指针按下、滚轮、相机飞行期间暂停，idle 后再恢复。
 */

export const AUTO_ROTATE_RESUME_DELAY_MS = 1200

export const AUTO_ROTATE_TICK_MS = 32

export const AUTO_ROTATE_SPEED_DEG = 2

/**
 * 相机是否正在飞行（flyTo 期间不自转，避免和动画抢相机）。
 *
 * @param {object} viewer Cesium.Viewer
 * @returns {boolean} 正在飞行时为 true
 */
export function isCameraFlying(viewer) {
  return Boolean(viewer?.camera?._currentFlight)
}

/**
 * 按帧绕地球自转轴旋转相机。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @param {number} deltaMs 距上一帧的毫秒数
 * @param {number} degreesPerSecond 自转速度，度/秒
 * @returns {number} 本帧转过的弧度，未旋转时为 0
 */
export function rotateGlobe(viewer, CesiumLib, deltaMs, degreesPerSecond) {
  if (!viewer || deltaMs <= 0) return 0
  const radiansPerSecond = CesiumLib.Math.toRadians(degreesPerSecond)
  const radians = radiansPerSecond * (deltaMs / 1000)
  if (radians === 0) return 0
  viewer.camera.rotate(CesiumLib.Cartesian3.UNIT_Z, radians)
  viewer.scene.requestRender()
  return radians
}

/**
 * 计算本帧是否允许自转。
 *
 * @param {object} viewer Cesium.Viewer
 * @param {object} state 自转状态
 * @param {boolean} state.isPointerDown 指针是否按下
 * @param {number} state.lastInteractAt 最近交互时间戳
 * @param {() => boolean} state.shouldRotate 业务侧是否允许自转
 * @returns {boolean} 应旋转时为 true
 */
export function canAutoRotate(viewer, state) {
  if (!state.shouldRotate() || !viewer) return false
  if (state.isPointerDown || isCameraFlying(viewer)) return false
  return Date.now() - state.lastInteractAt >= AUTO_ROTATE_RESUME_DELAY_MS
}

/**
 * 把指针按下/抬起/滚轮绑到 canvas，用于暂停自转。
 *
 * @param {HTMLCanvasElement} canvas Cesium 画布
 * @param {object} state 自转状态，函数会改写其字段
 * @returns {() => void} 解绑函数
 */
export function bindAutoRotatePointerEvents(canvas, state) {
  const onDown = () => {
    state.isPointerDown = true
    state.lastInteractAt = Date.now()
  }
  const onUp = () => {
    if (!state.isPointerDown) return
    state.isPointerDown = false
    state.lastInteractAt = Date.now()
  }
  const onWheel = () => {
    state.lastInteractAt = Date.now()
  }
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('wheel', onWheel, { passive: true })
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
  return () => {
    canvas.removeEventListener('pointerdown', onDown)
    canvas.removeEventListener('wheel', onWheel)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
  }
}

/**
 * 启动独立的自转循环。
 *
 * @param {object} options 循环配置
 * @param {() => object|null} options.getViewer 获取 Viewer
 * @param {object} options.CesiumLib Cesium 命名空间
 * @param {object} options.state 自转状态
 * @param {() => number} options.getSpeedDegPerSec 当前速度（度/秒）
 * @param {(viewer: object, radians: number) => void} [options.onRotate] 每次自转后回调
 * @returns {number} interval id
 */
export function startGlobeRotateLoop(options) {
  const { getViewer, CesiumLib, state, getSpeedDegPerSec, onRotate } = options
  const tick = () => {
    const viewer = getViewer()
    if (!viewer || viewer.isDestroyed()) return
    const now = performance.now()
    const delta = state.lastTickTime ? Math.min(80, now - state.lastTickTime) : 16
    state.lastTickTime = now
    if (!canAutoRotate(viewer, state)) return
    const radians = rotateGlobe(viewer, CesiumLib, delta, getSpeedDegPerSec())
    if (radians && onRotate) onRotate(viewer, radians)
  }
  tick()
  return window.setInterval(tick, AUTO_ROTATE_TICK_MS)
}
