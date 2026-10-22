/**
 * potreeLongitudinalElevationUtils.js
 * 纵断线高程可视化工具
 *
 * 实际纵断线：
 *   - 折点用 properties.color 的径向渐变球体（中心高光 → 主色 → 深色 → 透明边缘）
 *   - 相邻点之间用蓝色 Cylinder 连线
 * 设计值：
 *   - 只画连线，不加圆点
 *   - 连线用绿色 Cylinder
 *
 * ⚠️ frustumCulled = false（必须）：
 *   EPSG:4543 坐标数值极大（~658000, ~2611000），THREE 视锥剔除会用包围球
 *   计算可见性，大坐标会导致错误剔除（对象实际可见却被认为在视锥外）。
 */

 import * as THREE from 'three'

 export const ACTUAL_LINE_COLOR  = 0x1F6BFF   // 实测连线：蓝色
 export const DESIGN_COLOR       = 0x0BFF41  // 设计连线：绿色
 
 // 合格/不合格渐变的明确颜色（不依赖 properties.color 的具体值）
 export const COLOR_QUALIFIED    = { r: 0,   g: 220, b: 80  }   // 鲜绿
 export const COLOR_UNQUALIFIED  = { r: 255, g: 50,  b: 50  }   // 鲜红
 
 const ACTUAL_SPHERE_R    = 1.0        // 实测折点球半径（米）
 const CYLINDER_R         = 0.3        // 连线圆柱半径（米）
 const CYLINDER_SEGS      = 6          // 圆柱截面边数
 
 /**
  * 判断该测点是否合格
  * 优先取 properties.qualified（boolean），
  * 没有时从 properties.color 判断（绿色系 → 合格，红色系 → 不合格）
  */
 function isQualified(props) {
   if (props.qualified !== undefined) return !!props.qualified
   if (props.isQualified !== undefined) return !!props.isQualified
   // 通过 color 字段推断：解析 RGB，G > R 视为绿色（合格）
   const hex = parseInt((props.color ?? '#FF0000').replace('#', ''), 16)
   const r = (hex >> 16) & 0xff
   const g = (hex >> 8)  & 0xff
   return g > r
 }
 
 // ─────────────────────────────────────────────────────────────
 // 内部辅助
 // ─────────────────────────────────────────────────────────────
 
 /**
  * 生成球体渐变贴图：填满整个方形 Canvas（无透明区域）。
  * 无透明 → MeshBasicMaterial 无需 transparent:true → 不会有深度排序问题。
  * 渐变：中心白色高光 → 主色 → 暗色边缘
  *
  * @param {boolean} qualified  true=合格（绿色），false=不合格（红色）
  */
 function makeGradientTexture(qualified) {
   const SIZE = 128
   const canvas = document.createElement('canvas')
   canvas.width  = SIZE
   canvas.height = SIZE
   const ctx = canvas.getContext('2d')
 
   const { r, g, b } = qualified ? COLOR_QUALIFIED : COLOR_UNQUALIFIED
   const dr = (r * 0.35) | 0
   const dg = (g * 0.35) | 0
   const db = (b * 0.35) | 0
 
   // 径向渐变填满整个方形，半径稍大于对角线，确保四角也有颜色（不留白）
   const cx = SIZE / 2, cy = SIZE / 2
   const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, SIZE * 0.72)
   grad.addColorStop(0.00, `rgb(255,255,255)`)          // 中心白色高光
   grad.addColorStop(0.30, `rgb(${r},${g},${b})`)       // 主色（绿/红）
   grad.addColorStop(1.00, `rgb(${dr},${dg},${db})`)    // 暗色边缘
 
   ctx.fillStyle = grad
   ctx.fillRect(0, 0, SIZE, SIZE)   // 填满整个方形，无透明
 
   return new THREE.CanvasTexture(canvas)
 }
 
 /**
  * 创建渐变球体 Mesh（与原来 makeSphere 结构完全一致）
  * 用渐变 CanvasTexture 替代纯色，其余参数不变。
  *
  * @param {number}  x, y, z    世界坐标（EPSG:4543 原始值）
  * @param {number}  radius     球半径（米）
  * @param {boolean} qualified  true=合格（绿色渐变），false=不合格（红色渐变）
  * @returns {THREE.Mesh}
  */
 function makeGradientSphere(x, y, z, radius, qualified) {
   const geo     = new THREE.SphereGeometry(radius, 16, 16)
   const texture = makeGradientTexture(qualified)
   const mat     = new THREE.MeshBasicMaterial({
     map:        texture,
     depthWrite: true,    // 与原来 makeSphere 一致，不开透明，不会有排序问题
   })
   const mesh = new THREE.Mesh(geo, mat)
   mesh.position.set(x, y, z)
   mesh.frustumCulled = false   // EPSG:4543 大坐标必须关闭
   return mesh
 }
 
 /**
  * 用 CylinderGeometry 连接两个点。
  * Three.js Cylinder 默认沿 Y 轴，用四元数旋转到目标方向。
  */
 function makeCylinder(a, b, colorHex) {
   const dir    = new THREE.Vector3().subVectors(b, a)
   const length = dir.length()
   if (length < 1e-6) return null
 
   const geo  = new THREE.CylinderGeometry(CYLINDER_R, CYLINDER_R, length, CYLINDER_SEGS, 1)
   const mat  = new THREE.MeshBasicMaterial({
     color:       colorHex,
     depthWrite:  true,
     transparent: true,
     opacity:     0.9,
   })
   const mesh = new THREE.Mesh(geo, mat)
 
   const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5)
   mesh.position.copy(mid)
   mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
   mesh.frustumCulled = false   // 同上，大坐标必须关闭
   return mesh
 }
 
 // ─────────────────────────────────────────────────────────────
 // 公开 API
 // ─────────────────────────────────────────────────────────────
 
 /**
  * buildLongitudinalElevationLines
  *
  * @param {object} viewer    Potree viewer 实例
  * @param {Array}  features  longitudinal_elevation.geojson.features（Point 类型）
  * @returns {{ group: THREE.Group }}
  */
 export function buildLongitudinalElevationLines(viewer, features) {
   const group = new THREE.Group()
   group.name  = 'longitudinalElevationGroup'
 
   if (!viewer || !features?.length) {
     viewer?.scene?.scene?.add(group)
     return { group }
   }
 
   // ── 收集坐标（直接使用原始 EPSG:4543 坐标，与 buildThicknessSpheres 一致）
   const actualPts   = []
   const designPts   = []
   const qualifieds  = []   // 每个测点是否合格
 
   for (const feat of features) {
     const [fx, fy, fz] = feat.geometry.coordinates
     const { designValue } = feat.properties
 
     actualPts.push(new THREE.Vector3(fx, fy, fz))
     designPts.push(new THREE.Vector3(fx, fy, designValue))
     qualifieds.push(isQualified(feat.properties))
   }
 
   // ── 实测折点球体（合格=绿色渐变，不合格=红色渐变）───────────
   for (let i = 0; i < actualPts.length; i++) {
     const p  = actualPts[i]
     const sp = makeGradientSphere(p.x, p.y, p.z, ACTUAL_SPHERE_R, qualifieds[i])
     sp.userData = {
       type:         'longitudinalActualPoint',
       index:        i,
       featureProps: features[i].properties,
     }
     group.add(sp)
   }
 
   // ── 实测连线（蓝色，逐段 Cylinder）────────────────────────────
   for (let i = 0; i < actualPts.length - 1; i++) {
     const cyl = makeCylinder(actualPts[i], actualPts[i + 1], ACTUAL_LINE_COLOR)
     if (cyl) group.add(cyl)
   }
 
   // ── 设计连线（绿色，逐段 Cylinder，不加圆点）──────────────────
   for (let i = 0; i < designPts.length - 1; i++) {
     const cyl = makeCylinder(designPts[i], designPts[i + 1], DESIGN_COLOR)
     if (cyl) group.add(cyl)
   }
 
   viewer.scene.scene.add(group)
   return { group }
 }
 
 /**
  * disposeLongitudinalElevationLines
  * 清理场景中的纵断线高程对象，释放 GPU 资源
  */
 export function disposeLongitudinalElevationLines(viewer, handle) {
   if (!handle?.group) return
   handle.group.traverse((obj) => {
     if (obj.geometry) obj.geometry.dispose()
     if (obj.material) {
       const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
       mats.forEach(m => { m.map?.dispose(); m.dispose() })
     }
   })
   viewer?.scene?.scene?.remove(handle.group)
 }
 
 /**
  * hitTestLongitudinalElevationPoints
  * 鼠标点击检测，返回命中的实测测点 properties，未命中返回 null
  * 采用与 potreeThicknessUtils 相同的 2D 投影距离算法
  *
  * @param {object}     viewer
  * @param {object}     handle   buildLongitudinalElevationLines 返回值
  * @param {MouseEvent} event
  * @param {number}     downX    mousedown 时的 clientX
  * @param {number}     downY    mousedown 时的 clientY
  * @returns {object|null}
  */
 export function hitTestLongitudinalElevationPoints(viewer, handle, event, downX, downY) {
   if (!handle?.group) return null
 
   // 超过 5 px 视为拖拽，不触发弹窗
   if (Math.abs(event.clientX - downX) > 5 || Math.abs(event.clientY - downY) > 5) return null
 
   const HIT_RADIUS_PX = 22
   const renderArea = viewer.renderArea
   const rect = renderArea.getBoundingClientRect()
 
   const cam = viewer.scene.getActiveCamera?.() ?? viewer.scene.camera
   if (!cam) return null
   cam.updateMatrixWorld(true)
 
   const mouseX = event.clientX - rect.left
   const mouseY = event.clientY - rect.top
   const w = rect.width
   const h = rect.height
 
   let best     = null
   let bestDist = Infinity
 
   handle.group.traverse((obj) => {
     if (obj.userData?.type !== 'longitudinalActualPoint') return
 
     const p = obj.position.clone().project(cam)
     if (p.z > 1) return   // 在相机背后
 
     const sx   = (p.x + 1) * 0.5 * w
     const sy   = (1 - p.y) * 0.5 * h
     const dist = Math.sqrt((sx - mouseX) ** 2 + (sy - mouseY) ** 2)
 
     if (dist < HIT_RADIUS_PX && dist < bestDist) {
       bestDist = dist
       best     = obj.userData.featureProps
     }
   })
 
   return best
 }
 