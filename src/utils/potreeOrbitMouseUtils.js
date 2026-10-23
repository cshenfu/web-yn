/**
 * 将 Potree OrbitControls 的鼠标操作改为：左键平移、右键旋转。
 * Potree 内部使用 MouseEvent.buttons 位掩码：左键 0b0001，右键 0b0010。
 */

const MOUSE_LEFT = 0b0001
const MOUSE_RIGHT = 0b0010

/**
 * 交换左键与右键的位掩码；其它按键组合保持不变。
 *
 * @param {number} mouse - 当前拖动使用的鼠标按键位掩码
 * @returns {number} 交换后的按键位掩码
 */
function swapLeftRightMouse(mouse) {
  if (mouse === MOUSE_LEFT) return MOUSE_RIGHT
  if (mouse === MOUSE_RIGHT) return MOUSE_LEFT
  return mouse
}

/**
 * 转发 drag 事件，并把空白处拖动的左/右键语义对调。
 *
 * @param {object} event - OrbitControls 收到的 drag 事件
 * @param {Array<Function>} originals - 原始 drag 监听函数
 * @returns {void}
 */
function dispatchSwappedOrbitDrag(event, originals) {
  const drag = event.drag
  if (!drag || drag.object != null) {
    originals.forEach((fn) => fn(event))
    return
  }

  const previousMouse = drag.mouse
  drag.mouse = swapLeftRightMouse(previousMouse)
  originals.forEach((fn) => fn(event))
  drag.mouse = previousMouse
}

/**
 * 将 viewer 默认轨道操控改为左键平移、右键旋转。
 *
 * @param {object} viewer - Potree.Viewer 实例
 * @returns {void}
 */
export function applyLeftPanRightRotate(viewer) {
  const controls = viewer?.orbitControls
  const dragListeners = controls?._listeners?.drag
  if (!dragListeners?.length) return

  const originals = dragListeners.slice()
  controls.removeEventListeners('drag')
  controls.addEventListener('drag', (event) => {
    dispatchSwappedOrbitDrag(event, originals)
  })
}
