/**
 * 打开 Potree 自带导航立方体，点击各面时平滑飞到对应标准视角。
 */
import {
  flyToStandardView,
  stopStandardViewFlight,
} from '@/utils/potreeViewFitUtils.js'

const CUBE_GAP_PX = 8
const FALLBACK_HEADER_PX = 72
const CUBE_SIZE_PX = 120
const FACE_SIZE = 128
const LABEL_FONT = '700 76px "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif'
const LABEL_COLOR = '#F8F9FB'

// 与顶栏菜单同一套蓝：上浅下深，前略亮，左右后依次收一点。
// 下、后从平面背面看，要先水平翻转；左、右还要按 UV 旋转。
const FACE_APPEARANCE = [
  { mesh: 'top', label: '上', fill: '#8FCBFF', turn: 0, flipX: false },
  { mesh: 'bottom', label: '下', fill: '#0E569E', turn: 0, flipX: true },
  { mesh: 'front', label: '前', fill: '#3B93F6', turn: 0, flipX: false },
  { mesh: 'back', label: '后', fill: '#2176D6', turn: 0, flipX: true },
  { mesh: 'left', label: '左', fill: '#4A9EF2', turn: 90, flipX: true },
  { mesh: 'right', label: '右', fill: '#5AAFF8', turn: -90, flipX: false },
]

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
 * 画一面的高光和细边，靠近顶栏按钮的玻璃边。
 *
 * @param {CanvasRenderingContext2D} ctx - 贴图画布
 * @returns {void}
 */
function paintFaceSheen(ctx) {
  const shade = ctx.createLinearGradient(0, 0, 0, FACE_SIZE)
  shade.addColorStop(0, 'rgba(255,255,255,0.32)')
  shade.addColorStop(0.46, 'rgba(255,255,255,0)')
  shade.addColorStop(1, 'rgba(6,40,96,0.2)')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, FACE_SIZE, FACE_SIZE)
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'
  ctx.lineWidth = 5
  ctx.strokeRect(3.5, 3.5, FACE_SIZE - 7, FACE_SIZE - 7)
}

/**
 * 把汉字画到贴图中心，并按该面的 UV 旋转。
 *
 * @param {CanvasRenderingContext2D} ctx - 贴图画布
 * @param {string} label - 面上的字
 * @param {number} turn - 顺时针旋转角度
 * @param {boolean} flipX - 是否先水平翻转，抵消背面观看的镜像
 * @returns {void}
 */
function paintFaceLabel(ctx, label, turn, flipX) {
  ctx.fillStyle = LABEL_COLOR
  ctx.font = LABEL_FONT
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.save()
  ctx.translate(FACE_SIZE / 2, FACE_SIZE / 2)
  if (flipX) ctx.scale(-1, 1)
  ctx.rotate((turn * Math.PI) / 180)
  ctx.fillText(label, 0, 2)
  ctx.restore()
}

/**
 * 生成单面贴图：底色、高光和汉字。
 *
 * @param {string} label - 面上的字
 * @param {string} fill - 底色
 * @param {number} turn - 顺时针旋转角度
 * @param {boolean} flipX - 是否先水平翻转
 * @returns {HTMLCanvasElement} 贴图画布
 */
function createFaceCanvas(label, fill, turn, flipX) {
  const canvas = document.createElement('canvas')
  canvas.width = FACE_SIZE
  canvas.height = FACE_SIZE
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = fill
  ctx.fillRect(0, 0, FACE_SIZE, FACE_SIZE)
  paintFaceSheen(ctx)
  paintFaceLabel(ctx, label, turn, flipX)
  return canvas
}

/**
 * 等 Potree 贴图加载完后，换成自定义画面。
 *
 * @param {object} mesh - 立方体的一个面
 * @param {HTMLCanvasElement} canvas - 新贴图
 * @returns {void}
 */
function paintFaceTexture(mesh, canvas) {
  const paint = () => {
    const map = mesh?.material?.map
    if (!map) return false
    map.image = canvas
    map.needsUpdate = true
    mesh.material.needsUpdate = true
    return true
  }
  if (paint()) return
  let tries = 0
  const timer = window.setInterval(() => {
    tries += 1
    if (paint() || tries >= 40) window.clearInterval(timer)
  }, 50)
}

/**
 * 把六个面改成顶栏同色系，并写上上下左右前后。
 *
 * @param {object} cube - Potree.NavigationCube
 * @returns {void}
 */
function applyNavigationCubeAppearance(cube) {
  FACE_APPEARANCE.forEach((face) => {
    const canvas = createFaceCanvas(face.label, face.fill, face.turn, face.flipX)
    paintFaceTexture(cube[face.mesh], canvas)
  })
}

/**
 * 把立方体点面和六个标准视角方法接到平滑飞行。
 *
 * @param {object} viewer - Potree.Viewer 实例
 * @param {() => void} [onStandardView] - 开始飞标准视角时回调
 * @returns {void}
 */
function bindStandardViewMethods(viewer, onStandardView) {
  viewer.setView = (face) => {
    onStandardView?.()
    flyToStandardView(viewer, face)
  }
  FACE_SETTERS.forEach(([name, face]) => {
    viewer[name] = () => {
      onStandardView?.()
      flyToStandardView(viewer, face)
    }
  })
}

/**
 * 显示 Potree 原生导航立方体，并启用点击面后的平滑标准视角。
 *
 * @param {object} viewer - Potree.Viewer 实例
 * @param {{onStandardView?: () => void}} [options] - 飞行前回调
 * @returns {void}
 */
export function enablePotreeNavigationCube(viewer, options = {}) {
  const cube = viewer?.navigationCube
  if (!cube || cube.externalRender) return

  cube.width = CUBE_SIZE_PX
  cube.screenOffsetTop = readCubeOffsetTop()
  cube.externalRender = true
  cube.visible = true
  applyNavigationCubeAppearance(cube)
  viewer.addEventListener('render.pass.end', () => {
    renderNavigationCubeOverlay(viewer)
  })
  viewer.orbitControls?.addEventListener('start', () => {
    stopStandardViewFlight(viewer)
  })
  bindStandardViewMethods(viewer, options.onStandardView)
}
