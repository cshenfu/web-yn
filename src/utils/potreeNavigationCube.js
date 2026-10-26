/**
 * 打开 Potree 自带导航立方体，点击各面时平滑飞到对应标准视角。
 */
import {
  flyToStandardView,
  stopStandardViewFlight,
} from '@/utils/potreeViewFitUtils.js'

const CUBE_GAP_PX = 8
const FALLBACK_HEADER_PX = 72

const FACE_SETTERS = [
  ['setFrontView', 'F'],
  ['setBackView', 'B'],
  ['setLeftView', 'L'],
  ['setRightView', 'R'],
  ['setTopView', 'U'],
  ['setBottomView', 'D'],
]

/**
 * 立方体顶边距：页面顶栏高度再留一点空隙，避免被顶栏挡住。
 *
 * @returns {number} 距画布顶部的像素
 */
function readCubeOffsetTop() {
  const layout = document.querySelector('.vis-layout')
  const raw = layout
    ? getComputedStyle(layout).getPropertyValue('--vis-header-height')
    : ''
  const header = Number.parseFloat(raw)
  const headerPx = Number.isFinite(header) ? header : FALLBACK_HEADER_PX
  return headerPx + CUBE_GAP_PX
}

/**
 * 读取渲染器尺寸。getSize 需要带 set 方法的对象。
 *
 * @param {object} renderer - THREE.WebGLRenderer
 * @returns {{x:number,y:number}} 宽高，单位与 setViewport 一致
 */
function readRendererSize(renderer) {
  const size = {
    x: 0,
    y: 0,
    /**
     * @param {number} width - 宽
     * @param {number} height - 高
     * @returns {{x:number,y:number}} 尺寸对象自身
     */
    set(width, height) {
      this.x = width
      this.y = height
      return this
    },
  }
  renderer.getSize(size)
  return size
}

/**
 * 把导航立方体画在画布右上角、顶栏下方。
 *
 * @param {object} viewer - Potree.Viewer 实例
 * @returns {void}
 */
function renderNavigationCubeOverlay(viewer) {
  const cube = viewer?.navigationCube
  const renderer = viewer?.renderer
  if (!cube?.visible || !renderer) return

  const size = readRendererSize(renderer)
  const cubeSize = cube.width
  const offsetTop = cube.screenOffsetTop || 0
  const x = size.x - cubeSize
  const y = Math.max(0, size.y - cubeSize - offsetTop)
  renderer.setViewport(x, y, cubeSize, cubeSize)
  renderer.clearDepth()
  renderer.render(cube, cube.camera)
  renderer.setViewport(0, 0, size.x, size.y)
}

/**
 * 把立方体点面和六个标准视角方法接到平滑飞行。
 *
 * @param {object} viewer - Potree.Viewer 实例
 * @returns {void}
 */
function bindStandardViewMethods(viewer) {
  viewer.setView = (face) => {
    flyToStandardView(viewer, face)
  }
  FACE_SETTERS.forEach(([name, face]) => {
    viewer[name] = () => flyToStandardView(viewer, face)
  })
}

/**
 * 显示 Potree 原生导航立方体，并启用点击面后的平滑标准视角。
 *
 * @param {object} viewer - Potree.Viewer 实例
 * @returns {void}
 */
export function enablePotreeNavigationCube(viewer) {
  const cube = viewer?.navigationCube
  if (!cube || cube.externalRender) return

  cube.screenOffsetTop = readCubeOffsetTop()
  cube.externalRender = true
  cube.visible = true
  viewer.addEventListener('render.pass.end', () => {
    renderNavigationCubeOverlay(viewer)
  })
  viewer.orbitControls?.addEventListener('start', () => {
    stopStandardViewFlight(viewer)
  })
  bindStandardViewMethods(viewer)
}
