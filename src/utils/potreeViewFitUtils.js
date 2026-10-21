/**
 * 道路工程点云默认视角：朝西、俯视 30°，比整盒取景再拉近一些。
 * Potree 约定 Z 向上、yaw=0 朝向 +Y（正北），yaw=+π/2 朝向 -X（正西）。
 */

const DEFAULT_YAW = (Math.PI / 2)-0.3 //旋转角度
const TILT_30_PITCH = -Math.PI / 6+0.15 //俯视角度
const FIT_PADDING = 1.04
export const ZOOM_IN_SCALE = 0.4 // 道路点云视角拉近比例，风机基础/吊装不使用
const MIN_DISTANCE = 1
const DEFAULT_FOV = 60
const FLY_DURATION_MS = 2000
const FAR_DISTANCE_SCALE = 8
const MIN_FAR_DISTANCE = 400
const FALLBACK_NEAR_DISTANCE = 80

/**
 * 取出 AABB 的 8 个角点。
 *
 * @param {{min: {x:number,y:number,z:number}, max: {x:number,y:number,z:number}}} box
 * @returns {Array<{x:number,y:number,z:number}>} 包围盒八角点
 */
function getBoxCorners(box) {
  const { min, max } = box
  return [
    { x: min.x, y: min.y, z: min.z },
    { x: max.x, y: min.y, z: min.z },
    { x: min.x, y: max.y, z: min.z },
    { x: max.x, y: max.y, z: min.z },
    { x: min.x, y: min.y, z: max.z },
    { x: max.x, y: min.y, z: max.z },
    { x: min.x, y: max.y, z: max.z },
    { x: max.x, y: max.y, z: max.z },
  ]
}

/**
 * 向量点积。
 *
 * @param {{x:number,y:number,z:number}} a - 向量 a
 * @param {{x:number,y:number,z:number}} b - 向量 b
 * @returns {number} a·b
 */
function dot3(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z
}

/**
 * 包围盒是否为空或无效。
 *
 * @param {{min?: {x:number,y:number,z:number}, max?: {x:number,y:number,z:number}}|null} box
 * @returns {boolean} 无效时为 true
 */
function isInvalidBox(box) {
  if (!box?.min || !box?.max) return true
  if (box.isEmpty?.()) return true
  return !(Number.isFinite(box.min.x) && Number.isFinite(box.max.x))
}

/**
 * 从 position 属性 range 读取真实点云范围（世界坐标）。
 *
 * @param {object} pointcloud - Potree 点云对象
 * @returns {{min: {x:number,y:number,z:number}, max: {x:number,y:number,z:number}}|null}
 */
function getPositionRangeBox(pointcloud) {
  const attrs = pointcloud?.pcoGeometry?.pointAttributes?.attributes
  const pos = Array.isArray(attrs) ? attrs.find(a => a?.name === 'position') : null
  const min = pos?.range?.[0]
  const max = pos?.range?.[1]
  if (!Array.isArray(min) || !Array.isArray(max) || min.length < 3 || max.length < 3) {
    return null
  }
  if (![min[0], min[1], min[2], max[0], max[1], max[2]].every(Number.isFinite)) {
    return null
  }
  return {
    min: { x: min[0], y: min[1], z: min[2] },
    max: { x: max[0], y: max[1], z: max[2] },
  }
}

/**
 * 合并多个点云的紧包围盒；没有属性范围时回退到八叉树盒。
 *
 * @param {object} viewer - Potree.Viewer 实例
 * @returns {{min: {x:number,y:number,z:number}, max: {x:number,y:number,z:number}}|null}
 */
function getPointCloudWorldBox(viewer) {
  const clouds = viewer?.scene?.pointclouds ?? []
  const boxes = clouds.map(getPositionRangeBox).filter(Boolean)
  if (boxes.length) {
    return {
      min: {
        x: Math.min(...boxes.map(b => b.min.x)),
        y: Math.min(...boxes.map(b => b.min.y)),
        z: Math.min(...boxes.map(b => b.min.z)),
      },
      max: {
        x: Math.max(...boxes.map(b => b.max.x)),
        y: Math.max(...boxes.map(b => b.max.y)),
        z: Math.max(...boxes.map(b => b.max.z)),
      },
    }
  }
  return viewer.getBoundingBox?.(clouds) ?? null
}

/**
 * 读取画布宽高比。
 *
 * @param {object} viewer - Potree.Viewer 实例
 * @returns {number} 宽 / 高
 */
function getCanvasAspect(viewer) {
  const el = viewer?.renderer?.domElement
  const width = el?.clientWidth || 1
  const height = el?.clientHeight || 1
  return width / Math.max(height, 1)
}

/**
 * 按 Potree 约定把透视相机朝向与当前 yaw/pitch 对齐。
 *
 * @param {object} camera - THREE.PerspectiveCamera
 * @param {object} view - Potree View
 * @param {number} fovDeg - 垂直视场角，单位度
 * @param {number} aspect - 画布宽高比
 * @returns {void}
 */
function alignCameraToView(camera, view, fovDeg, aspect) {
  if (!camera) return
  camera.fov = fovDeg
  camera.aspect = aspect
  camera.rotation.order = 'ZXY'
  camera.rotation.x = Math.PI / 2 + view.pitch
  camera.rotation.y = 0
  camera.rotation.z = view.yaw
  camera.updateProjectionMatrix?.()
  camera.updateMatrix?.()
  camera.updateMatrixWorld?.(true)
}

/**
 * 从相机矩阵读取右 / 上 / 前方向。
 *
 * @param {object} camera - THREE.Camera
 * @param {object} view - Potree View，矩阵不可用时回退
 * @returns {{right: object, up: object, forward: object}} 相机基向量
 */
function getCameraBasis(camera, view) {
  const e = camera?.matrixWorld?.elements
  if (e) {
    return {
      right: { x: e[0], y: e[1], z: e[2] },
      up: { x: e[4], y: e[5], z: e[6] },
      forward: { x: -e[8], y: -e[9], z: -e[10] },
    }
  }
  const forward = view.direction.clone().normalize()
  const right = view.getSide().clone().normalize()
  return { forward, right, up: right.clone().cross(forward).normalize() }
}

/**
 * 计算让 AABB 刚好落入透视视锥所需的相机距离。
 *
 * @param {{min: {x:number,y:number,z:number}, max: {x:number,y:number,z:number}}} box
 * @param {{x:number,y:number,z:number}} center - 包围盒中心
 * @param {{x:number,y:number,z:number}} forward - 视线方向
 * @param {{x:number,y:number,z:number}} right - 相机右方向
 * @param {{x:number,y:number,z:number}} up - 相机上方向
 * @param {number} fovDeg - 垂直视场角，单位度
 * @param {number} aspect - 画布宽高比
 * @returns {number} 相机到包围盒中心的距离
 */
function computeFitDistance(box, center, forward, right, up, fovDeg, aspect) {
  const tanY = Math.tan(((fovDeg * Math.PI) / 180) / 2)
  const tanX = Math.max(tanY * Math.max(aspect, 1e-6), 1e-6)
  const safeTanY = Math.max(tanY, 1e-6)
  let distance = MIN_DISTANCE
  for (const p of getBoxCorners(box)) {
    const offset = { x: p.x - center.x, y: p.y - center.y, z: p.z - center.z }
    const x = dot3(offset, right)
    const y = dot3(offset, up)
    const z = dot3(offset, forward)
    distance = Math.max(distance, Math.abs(x) / tanX - z, Math.abs(y) / safeTanY - z)
  }
  return distance * FIT_PADDING
}

/**
 * 停掉轨道惯性，避免随后一帧把刚设好的视角冲掉。
 *
 * @param {object} viewer - Potree.Viewer 实例
 * @returns {void}
 */
function stopOrbitInertia(viewer) {
  const controls = viewer?.controls
  if (!controls) return
  controls.stop?.()
  controls.stopTweens?.()
  controls.yawDelta = 0
  controls.pitchDelta = 0
  controls.radiusDelta = 0
  controls.panDelta?.set?.(0, 0)
}

/**
 * 沿视线反方向得到相机位置。
 *
 * @param {{x:number,y:number,z:number}} target - 注视点
 * @param {{x:number,y:number,z:number}} forward - 视线方向
 * @param {number} distance - 相机到注视点的距离，单位米
 * @returns {number[]} [x, y, z]
 */
function cameraPosFromTarget(target, forward, distance) {
  return [
    target.x - forward.x * distance,
    target.y - forward.y * distance,
    target.z - forward.z * distance,
  ]
}

/**
 * 从路由参数读取投影坐标飞入目标。
 *
 * @param {object|null|undefined} query - vue-router query
 * @returns {{x: number, y: number}|null} 平面坐标，没有则 null
 */
export function readProjectedFlyTarget(query) {
  const x = Number(query?.x)
  const y = Number(query?.y)
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null
  return { x, y }
}

/**
 * 取飞入注视点的高程：优先点云包围盒中心 Z。
 *
 * @param {{min: {z:number}, max: {z:number}}|null} box - 点云包围盒
 * @returns {number} 注视点 Z
 */
function resolveFlyTargetZ(box) {
  if (isInvalidBox(box)) return 0
  return (box.min.z + box.max.z) / 2
}

/**
 * 计算由远及近飞入的远距和近距。
 *
 * @param {object} viewer - Potree.Viewer 实例
 * @param {object} view - Potree View
 * @param {{min: object, max: object}|null} box - 点云包围盒
 * @param {{x:number,y:number,z:number}} target - 注视点
 * @param {number} [zoomScale=1] - 近距缩放，小于 1 为拉近
 * @returns {{forward: object, nearDistance: number, farDistance: number}}
 */
function computeFlyDistances(viewer, view, box, target, zoomScale = 1) {
  const fov = viewer.scene.cameraP?.fov || DEFAULT_FOV
  const aspect = getCanvasAspect(viewer)
  alignCameraToView(viewer.scene.cameraP, view, fov, aspect)
  const { forward, right, up } = getCameraBasis(viewer.scene.cameraP, view)
  const fitted = isInvalidBox(box)
    ? FALLBACK_NEAR_DISTANCE
    : computeFitDistance(box, target, forward, right, up, fov, aspect)
  const scale = Number.isFinite(zoomScale) && zoomScale > 0 ? zoomScale : 1
  const nearDistance = fitted * scale
  return {
    forward,
    nearDistance,
    farDistance: Math.max(nearDistance * FAR_DISTANCE_SCALE, MIN_FAR_DISTANCE),
  }
}

/**
 * 朝西俯视 30°，从远处飞到投影坐标对应的基坑中心。
 *
 * @param {object} viewer - Potree.Viewer 实例
 * @param {number} x - 东距，单位米
 * @param {number} y - 北距，单位米
 * @param {number} [duration=2000] - 飞行时长，单位毫秒
 * @param {number} [zoomScale=1] - 近距缩放，道路拉近时传 ZOOM_IN_SCALE
 * @returns {boolean} 是否开始飞行
 */
export function flyToProjectedCenter(
  viewer, x, y, duration = FLY_DURATION_MS, zoomScale = 1,
) {
  const view = viewer?.scene?.view
  if (!view || !Number.isFinite(x) || !Number.isFinite(y)) return false

  view.yaw = DEFAULT_YAW
  view.pitch = TILT_30_PITCH
  stopOrbitInertia(viewer)

  const box = getPointCloudWorldBox(viewer)
  const target = { x, y, z: resolveFlyTargetZ(box) }
  const { forward, nearDistance, farDistance } = computeFlyDistances(
    viewer, view, box, target, zoomScale,
  )
  const farPos = cameraPosFromTarget(target, forward, farDistance)
  const nearPos = cameraPosFromTarget(target, forward, nearDistance)

  view.radius = farDistance
  view.position.set(farPos[0], farPos[1], farPos[2])
  view.lookAt(target)

  if (duration <= 0 || typeof view.setView !== 'function') {
    view.radius = nearDistance
    view.position.set(nearPos[0], nearPos[1], nearPos[2])
    view.lookAt(target)
    return true
  }

  view.setView(nearPos, [target.x, target.y, target.z], duration, () => {
    view.radius = nearDistance
    viewer.setMoveSpeed?.(nearDistance)
  })
  return true
}

/**
 * 将视角设为朝西、俯视 30°，并把点云包围盒居中后略微拉近。
 *
 * @param {object} viewer - Potree.Viewer 实例
 * @returns {void}
 */
export function fitPointCloudNorth45(viewer) {
  const view = viewer?.scene?.view
  if (!view) return

  view.yaw = DEFAULT_YAW
  view.pitch = TILT_30_PITCH
  stopOrbitInertia(viewer)

  const box = getPointCloudWorldBox(viewer)
  if (isInvalidBox(box)) {
    viewer.fitToScreen?.()
    return
  }

  const center = {
    x: (box.min.x + box.max.x) / 2,
    y: (box.min.y + box.max.y) / 2,
    z: (box.min.z + box.max.z) / 2,
  }
  const fov = viewer.scene.cameraP?.fov || DEFAULT_FOV
  const aspect = getCanvasAspect(viewer)
  alignCameraToView(viewer.scene.cameraP, view, fov, aspect)
  const { forward, right, up } = getCameraBasis(viewer.scene.cameraP, view)
  const distance = computeFitDistance(box, center, forward, right, up, fov, aspect)
    * ZOOM_IN_SCALE

  view.radius = distance
  view.position.set(
    center.x - forward.x * distance,
    center.y - forward.y * distance,
    center.z - forward.z * distance,
  )
}
