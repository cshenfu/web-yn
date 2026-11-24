/**
 * Potree 原生长度 / 面积测量控制：启动、右键或 Esc 结束、清除与清理。
 */

import { ref } from 'vue'

const MEASURE_PRESETS = {
  distance: {
    minPoints: 2,
    hint: '左键点击点云选点，右键或 Esc 结束测距',
    options: {
      showDistances: true,
      showArea: false,
      closed: false,
      name: 'Distance',
    },
  },
  area: {
    minPoints: 3,
    hint: '左键依次选 3 个及以上点，右键或 Esc 闭合测面',
    options: {
      showDistances: true,
      showArea: true,
      closed: true,
      name: 'Area',
    },
  },
}

/**
 * 读取指定测量模式预设。
 *
 * @param {'distance'|'area'} mode - 测量模式
 * @returns {object|null} 预设配置，无效模式返回 null
 */
function getMeasurePreset(mode) {
  return MEASURE_PRESETS[mode] ?? null
}

/**
 * 同步画布光标与测量激活标记。
 *
 * @param {object|null|undefined} viewer - Potree Viewer
 * @param {boolean} active - 是否处于测量选点状态
 * @returns {void}
 */
function setViewerMeasuringFlag(viewer, active) {
  if (!viewer) return
  viewer.__measuringActive = active
  const dom = viewer.renderer?.domElement
  if (dom) dom.style.cursor = active ? 'crosshair' : ''
}

/**
 * 若本次测量点数未达到有效下限，则将其从场景移除。
 *
 * @param {object|null|undefined} viewer - Potree Viewer
 * @param {object|null} measure - Potree Measure 实例
 * @param {number} minPoints - 最少有效点数
 * @returns {void}
 */
function pruneIncompleteMeasure(viewer, measure, minPoints) {
  if (!viewer?.scene || !measure) return
  const count = measure.points?.length ?? 0
  if (count < minPoints) {
    viewer.scene.removeMeasurement(measure)
  }
}

/**
 * 管理 Potree 原生长度与面积测量工具。
 *
 * @param {object} options - 配置项
 * @param {() => object|null|undefined} options.getViewer - 获取主 Viewer
 * @param {() => boolean} options.hasPointCloud - 当前是否已加载点云
 * @returns {object} 测量响应式状态与操作方法
 */
export function usePotreeMeasure({ getViewer, hasPointCloud }) {
  const activeMode = ref('')
  const measureCount = ref(0)
  const session = {
    mode: '',
    measure: null,
    cleanupListeners: null,
  }

  /**
   * 同步场景中已存在的测量数量。
   *
   * @returns {void}
   */
  const syncMeasureCount = () => {
    const list = getViewer()?.scene?.measurements
    measureCount.value = Array.isArray(list) ? list.length : 0
  }

  /**
   * 解绑当前测量会话挂载的 DOM 与键盘监听。
   *
   * @returns {void}
   */
  const detachSessionListeners = () => {
    session.cleanupListeners?.()
    session.cleanupListeners = null
  }

  /**
   * 结束当前测量会话：清理不足点数的测量并还原状态。
   *
   * @param {boolean} forceCancel - 是否主动向 Potree 派发取消事件
   * @returns {void}
   */
  const finishSession = (forceCancel) => {
    const viewer = getViewer()
    const { mode, measure } = session
    detachSessionListeners()
    session.mode = ''
    session.measure = null
    activeMode.value = ''

    if (viewer && forceCancel) {
      viewer.dispatchEvent({ type: 'cancel_insertions' })
      if (viewer.inputHandler?.drag) viewer.inputHandler.drag = null
    }

    const preset = getMeasurePreset(mode)
    if (preset) pruneIncompleteMeasure(viewer, measure, preset.minPoints)
    setViewerMeasuringFlag(viewer, false)
    syncMeasureCount()
  }

  /**
   * 为本次测量绑定右键结束与 Esc 取消监听。
   *
   * @param {object} viewer - Potree Viewer
   * @returns {void}
   */
  const attachSessionListeners = (viewer) => {
    const dom = viewer.renderer?.domElement
    const onMouseUp = (event) => {
      if (event.button === 2) finishSession(false)
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape') finishSession(true)
    }
    dom?.addEventListener('mouseup', onMouseUp, false)
    window.addEventListener('keydown', onKeyDown)
    session.cleanupListeners = () => {
      dom?.removeEventListener('mouseup', onMouseUp, false)
      window.removeEventListener('keydown', onKeyDown)
    }
  }

  /**
   * 取消进行中的测量选点。
   *
   * @returns {void}
   */
  const cancelActiveMeasure = () => {
    if (!session.mode) return
    finishSession(true)
  }

  /**
   * 切换长度或面积测量；再次点击当前模式则取消选点。
   *
   * @param {'distance'|'area'} mode - 目标测量模式
   * @returns {void}
   */
  const toggleMeasure = (mode) => {
    const preset = getMeasurePreset(mode)
    if (!preset) return
    if (session.mode === mode) {
      finishSession(true)
      return
    }
    if (session.mode) finishSession(true)
    const viewer = getViewer()
    if (!viewer?.measuringTool || !hasPointCloud()) return

    setViewerMeasuringFlag(viewer, true)
    const measure = viewer.measuringTool.startInsertion(preset.options)
    session.mode = mode
    session.measure = measure
    activeMode.value = mode
    attachSessionListeners(viewer)
    syncMeasureCount()
  }

  /**
   * 清空全部测量结果并退出测量模式。
   *
   * @returns {void}
   */
  const clearMeasurements = () => {
    cancelActiveMeasure()
    const viewer = getViewer()
    viewer?.scene?.removeAllMeasurements?.()
    setViewerMeasuringFlag(viewer, false)
    syncMeasureCount()
  }

  /**
   * 读取当前测量模式对应的操作提示文案。
   *
   * @returns {string} 操作提示，未激活时为空字符串
   */
  const getActiveHint = () => getMeasurePreset(activeMode.value)?.hint ?? ''

  return {
    activeMode,
    measureCount,
    getActiveHint,
    toggleMeasure,
    cancelActiveMeasure,
    clearMeasurements,
    dispose: clearMeasurements,
  }
}
