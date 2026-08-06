/**
 * potreeWidthUtils.js （优化版 v4）
 *
 * 渲染方案：TubeGeometry + MeshBasicMaterial（与 potreeCenterLineUtils 一致）
 *
 *   为什么不用 Line2 + LineMaterial：
 *   potree.js 内部打包 THREE r124（UMD），不暴露 window.THREE。
 *   LineMaterial 的 GLSL 含有 #include <...> 指令，需要 npm THREE 的
 *   ShaderChunk 注册表。但 Potree 的 WebGLRenderer 使用自己的 ShaderChunk，
 *   两个注册表不互通，编译时报 "Can not resolve #include" 崩溃。
 *
 *   为什么不用 Potree.Measure：
 *   Potree 每帧 update loop 遍历所有 Measurement，重算边长/角度/标注，
 *   是拖动点云卡顿的直接原因。TubeGeometry 是静态几何，无每帧开销。
 *
 * 坐标精度：以首点为局部原点做偏移，mesh.position 还原世界坐标，
 *   几何体用局部坐标构建，避免 Float32 大坐标精度丢失。
 *
 * Z 高程优先级：
 *   1. sampleAllZ 采样 Z，且与 hintZ 偏差 ≤ HINT_TOLERANCE  ← 贴地优先
 *   2. GeoJSON hintZ（采样失败 or 偏差过大时）               ← 高程锚点
 *   3. 包围盒中心世界 Z                                      ← 最终兜底
 *
 * 外部 API 与原版完全兼容：
 *   buildWidthMeasures / disposeWidthMeasures / hitTestWidthMeasures
 */

 import * as THREE from 'three'

 // ─────────────────────────────────────────────────────────────
 // 管道样式常量
 // ─────────────────────────────────────────────────────────────
 
 const TUBE_RADIUS   = 0.4   // 管道半径（米），控制线的粗细
 const TUBE_SEGMENTS = 5     // 截面边数（5=五边形，8=更圆滑）
 
 // ─────────────────────────────────────────────────────────────
 // 等待点云节点就绪
 // ─────────────────────────────────────────────────────────────
 
 export const waitForPointCloudReady = (maxWaitMs = 5000) => {
   return new Promise(resolve => {
     const deadline = Date.now() + maxWaitMs
     setTimeout(() => {
       const poll = () => {
         const n = (typeof Potree !== 'undefined')
           ? (Potree.Global?.numNodesLoading ?? 0)
           : 0
         if (n === 0 || Date.now() > deadline) resolve()
         else setTimeout(poll, 150)
       }
       poll()
     }, 600)
   })
 }
 
 // ─────────────────────────────────────────────────────────────
 // 坐标系诊断
 // ─────────────────────────────────────────────────────────────
 
 export const diagnoseCRS = (viewer, sampleX, sampleY) => {
   const pc = viewer?.scene?.pointclouds?.[0]
   if (!pc) { console.warn('[diagnoseCRS] 无点云'); return }
 
   const bb  = pc.boundingBox
   const e   = pc.matrixWorld.elements
   const lx  = (bb.min.x + bb.max.x) * 0.5
   const ly  = (bb.min.y + bb.max.y) * 0.5
   const lz  = (bb.min.z + bb.max.z) * 0.5
   const wcx = e[0]*lx + e[4]*ly + e[8]*lz  + e[12]
   const wcy = e[1]*lx + e[5]*ly  + e[9]*lz  + e[13]
   const wcz = e[2]*lx + e[6]*ly + e[10]*lz + e[14]
 
   console.group('[potreeWidthUtils] 坐标系诊断')
   console.log('点云世界坐标中心:', { x: wcx.toFixed(2), y: wcy.toFixed(2), z: wcz.toFixed(2) })
   const dx = Math.abs(wcx - sampleX)
   const dy = Math.abs(wcy - sampleY)
   if (dx > 10000 || dy > 10000) {
     console.error('⚠️ 坐标系不匹配！dX=', dx.toFixed(0), 'dY=', dy.toFixed(0))
   } else {
     console.log('✅ 坐标系一致，dX=', dx.toFixed(2), 'dY=', dy.toFixed(2))
   }
   console.groupEnd()
 }
 
 // ─────────────────────────────────────────────────────────────
 // 点云世界坐标包围盒
 // ─────────────────────────────────────────────────────────────
 
 const getWorldBoundingBox = (pc) => {
   if (!pc?.boundingBox || !pc?.matrixWorld) return null
   return pc.boundingBox.clone().applyMatrix4(pc.matrixWorld)
 }
 
 // ─────────────────────────────────────────────────────────────
 // 批量地形 Z 采样（★ 优化：一次调用处理所有目标点）
 // ─────────────────────────────────────────────────────────────
 
 const sampleAllZ = (targets, viewer, searchRadius = 50) => {
   const n     = targets.length
   const bestZ = new Array(n).fill(null)
   const minD2 = new Float64Array(n).fill(Infinity)
   const R2    = searchRadius * searchRadius
 
   const pcs = viewer?.scene?.pointclouds
   if (!pcs?.length) return bestZ
 
   for (const pc of pcs) {
     const e = pc.matrixWorld.elements
 
     const stack = [pc.root]
     while (stack.length) {
       const node = stack.pop()
       if (!node) continue
 
       const bb = node.boundingBox
       if (bb) {
         const lcx = (bb.min.x + bb.max.x) * 0.5
         const lcy = (bb.min.y + bb.max.y) * 0.5
         const lcz = (bb.min.z + bb.max.z) * 0.5
         const wcx = e[0]*lcx + e[4]*lcy + e[8]*lcz + e[12]
         const wcy = e[1]*lcx + e[5]*lcy + e[9]*lcz + e[13]
         const hw  = (bb.max.x - bb.min.x + bb.max.y - bb.min.y) * 0.5 + searchRadius
 
         let anyNear = false
         for (let j = 0; j < n; j++) {
           const dx = wcx - targets[j].x
           const dy = wcy - targets[j].y
           if (dx*dx + dy*dy <= hw*hw) { anyNear = true; break }
         }
         if (!anyNear) continue
       }
 
       const ch = node.children
       if (ch) {
         if (Array.isArray(ch)) {
           for (const c of ch) { if (c) stack.push(c) }
         } else {
           for (const k of Object.keys(ch)) { if (ch[k]) stack.push(ch[k]) }
         }
       }
 
       if (!node.loaded) continue
       const geo    = node.geometryNode?.geometry ?? node.geometry
       const posArr = geo?.attributes?.position?.array
       if (!posArr?.length) continue
 
       for (let i = 0; i < posArr.length; i += 3) {
         const lx = posArr[i]
         const ly = posArr[i + 1]
         const lz = posArr[i + 2]
         const wx  = e[0]*lx + e[4]*ly + e[8]*lz + e[12]
         const wy  = e[1]*lx + e[5]*ly + e[9]*lz + e[13]
 
         for (let j = 0; j < n; j++) {
           const dx = wx - targets[j].x
           const dy = wy - targets[j].y
           const d2 = dx*dx + dy*dy
           if (d2 < minD2[j] && d2 < R2) {
             minD2[j] = d2
             bestZ[j] = e[2]*lx + e[6]*ly + e[10]*lz + e[14]
           }
         }
       }
     }
   }
 
   return bestZ
 }
 
 // ─────────────────────────────────────────────────────────────
 // 常量
 // ─────────────────────────────────────────────────────────────
 
 const TERRAIN_SEGMENTS = 4
 const HINT_TOLERANCE   = 30
 
 // ─────────────────────────────────────────────────────────────
 // 构建单条线的目标点列表（只生成 XY + t，不采样）
 // ─────────────────────────────────────────────────────────────
 
 const buildLineTargets = (x0, y0, x1, y1) => {
   const targets = []
   for (let i = 0; i <= TERRAIN_SEGMENTS; i++) {
     const t = i / TERRAIN_SEGMENTS
     targets.push({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, t })
   }
   return targets
 }
 
 // ─────────────────────────────────────────────────────────────
 // 将采样 Z 映射为最终 Vector3 列表（世界坐标）
 // ─────────────────────────────────────────────────────────────
 
 const resolveLinePoints = (
   targets, zArr, offset,
   hintZ0, hintZ1,
   fallbackZ, bbMinZ, bbMaxZ, zOffset,
 ) => {
   const pad = 50
   return targets.map((pt, i) => {
     const sampledZ = zArr[offset + i]
     const hintZ = (hintZ0 != null && hintZ1 != null)
       ? hintZ0 + (hintZ1 - hintZ0) * pt.t
       : null
 
     if (sampledZ != null) {
       if (hintZ != null && Math.abs(sampledZ - hintZ) > HINT_TOLERANCE) {
         return new THREE.Vector3(pt.x, pt.y, hintZ + zOffset)
       }
       return new THREE.Vector3(pt.x, pt.y, sampledZ + zOffset)
     }
 
     if (hintZ != null && hintZ >= bbMinZ - pad && hintZ <= bbMaxZ + pad) {
       return new THREE.Vector3(pt.x, pt.y, hintZ + zOffset)
     }
 
     return new THREE.Vector3(pt.x, pt.y, fallbackZ + zOffset)
   })
 }
 
 // ─────────────────────────────────────────────────────────────
 // 用 TubeGeometry 构建一条宽度线
 //
 // ★ 局部原点偏移（与 potreeCenterLineUtils 完全一致的做法）：
 //   - 几何体用 localPts（相对于 ox/oy/oz 的局部坐标）构建
 //   - mesh.position.set(ox, oy, oz) 还原世界坐标
 //   - group 本身保持在 (0,0,0)，不再额外设置 position
 //   - 端点球体直接用世界坐标作为 position（group 在原点，无父级偏移）
 // ─────────────────────────────────────────────────────────────
 
 const _sphereGeom = new THREE.SphereGeometry(TUBE_RADIUS * 1.2, 8, 6)
 
 const buildTubeMesh = (worldPts, colorStr, scene, props) => {
   const color = new THREE.Color(colorStr)
 
   // 局部原点 = 首点世界坐标（与 potreeCenterLineUtils 完全一致）
   const ox = worldPts[0].x
   const oy = worldPts[0].y
   const oz = worldPts[0].z
 
   // 几何体用局部坐标构建，消除 Float32 大坐标精度丢失
   const localPts = worldPts.map(p =>
     new THREE.Vector3(p.x - ox, p.y - oy, p.z - oz)
   )
 
   const curve = new THREE.CatmullRomCurve3(localPts, false, 'catmullrom', 0)
   const tubularSegments = localPts.length * 2
 
   const geo = new THREE.TubeGeometry(curve, tubularSegments, TUBE_RADIUS, TUBE_SEGMENTS, false)
   const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
 
   const tubeMesh = new THREE.Mesh(geo, mat)
   // ★ 关键：mesh.position 还原世界坐标，group 在 (0,0,0) 不叠加偏移
   tubeMesh.position.set(ox, oy, oz)
   tubeMesh.frustumCulled = false
 
   // 端点球体：group 在原点，所以直接用世界坐标
   const makeSphere = (worldPos) => {
     const s = new THREE.Mesh(
       _sphereGeom,
       new THREE.MeshBasicMaterial({ color }),
     )
     s.position.set(worldPos.x, worldPos.y, worldPos.z)
     s.frustumCulled = false
     return s
   }
 
   const s0 = makeSphere(worldPts[0])
   const s1 = makeSphere(worldPts[worldPts.length - 1])
 
   // group 位置保持 (0,0,0)，只作为容器方便统一 dispose
   const group = new THREE.Group()
   group.add(tubeMesh, s0, s1)
   group.frustumCulled = false
 
   group.userData = {
     featureProps:    props,
     featureType:     'width',
     _tubeMesh:       tubeMesh,
     _geo:            geo,
     _mat:            mat,
     _endpointMeshes: [s0, s1],
   }
 
   scene.add(group)
   return group
 }
 
 // ─────────────────────────────────────────────────────────────
 // 主函数：buildWidthMeasures
 // ─────────────────────────────────────────────────────────────
 
 /**
  * 从 GeoJSON 构建宽度线集合。
  * 返回 THREE.Group 数组（外部 API 与原版 Potree.Measure 数组兼容）。
  *
  * @param {object}  geojson
  * @param {object}  viewer
  * @param {number}  fallbackZ
  * @param {number}  lineWidth    保留参数（兼容原版调用签名，实际粗细由 TUBE_RADIUS 控制）
  * @param {number}  zOffset      贴地偏移（m），默认 0.5
  * @param {boolean} debugCRS
  * @returns {Array<THREE.Group>}
  */
 export const buildWidthMeasures = (
   geojson,
   viewer,
   fallbackZ = 0,
   lineWidth = 3,
   zOffset = 0.5,
   debugCRS = false,
 ) => {
   if (!geojson?.features?.length) return []
 
   const pc      = viewer.scene.pointclouds[0]
   const worldBb = getWorldBoundingBox(pc)
   const bbMinZ    = worldBb?.min?.z ?? (fallbackZ - 200)
   const bbMaxZ    = worldBb?.max?.z ?? (fallbackZ + 200)
   const bbCenterZ = (bbMinZ + bbMaxZ) * 0.5
 
   if (debugCRS) {
     console.log('[buildWidthMeasures] 世界坐标包围盒 Z 范围:', bbMinZ.toFixed(2), '~', bbMaxZ.toFixed(2))
     const first = geojson.features[0]?.geometry?.coordinates?.[0]
     if (first) {
       console.log('[buildWidthMeasures] 第一个 hintZ:', first[2])
       diagnoseCRS(viewer, first[0], first[1])
     }
   }
 
   const threeScene = viewer.scene.scene
 
   // ★ 关键优化：合并所有 feature 目标点，一次性 sampleAllZ
   const validFeatures = geojson.features.filter(f => {
     const c = f.geometry?.coordinates
     return c && c.length >= 2
   })
 
   const allTargets          = []
   const featureTargetRanges = []
 
   for (const feature of validFeatures) {
     const coords   = feature.geometry.coordinates
     const [x0, y0] = coords[0]
     const [x1, y1] = coords[1]
     const targets  = buildLineTargets(x0, y0, x1, y1)
     featureTargetRanges.push({ start: allTargets.length, count: targets.length })
     for (const t of targets) allTargets.push(t)
   }
 
   // 一次树遍历，完成所有 Z 采样
   const allZ = sampleAllZ(allTargets, viewer)
 
   const groups = []
 
   for (let fi = 0; fi < validFeatures.length; fi++) {
     const feature = validFeatures[fi]
     const coords  = feature.geometry.coordinates
     const props   = feature.properties ?? {}
 
     const [x0, y0, geoZ0 = null] = coords[0]
     const [x1, y1, geoZ1 = null] = coords[1]
 
     const { start, count } = featureTargetRanges[fi]
     const targets = allTargets.slice(start, start + count)
 
     const worldPts = resolveLinePoints(
       targets, allZ, start,
       geoZ0, geoZ1,
       bbCenterZ, bbMinZ, bbMaxZ, zOffset,
     )
 
     const colorStr = props.color ?? '#0BFF41'
     const group    = buildTubeMesh(worldPts, colorStr, threeScene, props)
     groups.push(group)
   }
 
   return groups
 }
 
 // ─────────────────────────────────────────────────────────────
 // 生命周期管理
 // ─────────────────────────────────────────────────────────────
 
 export const disposeWidthMeasures = (measures, viewer) => {
   if (!measures?.length) return
   const threeScene = viewer?.scene?.scene
   for (const group of measures) {
     if (threeScene) threeScene.remove(group)
     group.userData?._geo?.dispose()
     group.userData?._mat?.dispose()
     for (const mesh of group.userData?._endpointMeshes ?? []) {
       mesh.geometry?.dispose()
       mesh.material?.dispose()
     }
   }
   measures.length = 0
 }
 
 // ─────────────────────────────────────────────────────────────
 // 点击拾取
 // ─────────────────────────────────────────────────────────────
 
 export const hitTestWidthMeasures = (measures, mouseX, mouseY, camera, rect) => {
   if (!measures?.length) return null
 
   const raycaster = new THREE.Raycaster()
   raycaster.setFromCamera(
     { x: (mouseX / rect.width) * 2 - 1, y: -(mouseY / rect.height) * 2 + 1 },
     camera,
   )
 
   for (const group of measures) {
     const tubeMesh   = group.userData?._tubeMesh
     const endMarkers = group.userData?._endpointMeshes ?? []
     const targets    = tubeMesh ? [tubeMesh, ...endMarkers] : endMarkers
     if (raycaster.intersectObjects(targets, false).length) {
       return group.userData?.featureProps ?? null
     }
   }
 
   return null
 }
 