/**
 * potreeWidthUtils.js
 *
 * 宽度线段在 Potree/THREE.js 场景中的工具方法。
 *
 * Z 高程优先级（混合模式）：
 *   1. sampleAllZ 采样 Z，且与 hintZ 偏差 ≤ HINT_TOLERANCE  ← 贴地优先
 *   2. GeoJSON hintZ（采样失败 or 采样值偏差过大时使用）     ← 高程锚点
 *   3. 包围盒中心世界 Z                                      ← 最终兜底
 *
 * ⚠️ 关键：pc.boundingBox 是 Potree 本地坐标，必须转换为世界坐标后
 *    再与 GeoJSON hintZ（世界坐标）比较，否则范围校验永远失败。
 */

 import * as THREE from 'three'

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
 // 坐标系诊断（开发期调用一次即可）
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
 // 点云世界坐标包围盒（修正版）
 // ─────────────────────────────────────────────────────────────
 
 /**
  * 将点云本地包围盒转换为世界坐标包围盒。
  * Potree 内部用较小的本地坐标存储（会减去全局偏移），
  * matrixWorld 包含该偏移，需要乘回来才能和 GeoJSON 世界坐标比较。
  */
 const getWorldBoundingBox = (pc) => {
   if (!pc?.boundingBox || !pc?.matrixWorld) return null
   const worldBb = pc.boundingBox.clone().applyMatrix4(pc.matrixWorld)
   return worldBb
 }
 
 // ─────────────────────────────────────────────────────────────
 // 批量地形 Z 采样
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
 // 沿线采样，返回贴地点列表
 // ─────────────────────────────────────────────────────────────
 
 const TERRAIN_SEGMENTS = 12
 
 /**
  * 采样Z与hintZ的最大允许偏差（米）。
  * 超过此值认为采到了错误节点，改用 hintZ。
  */
 const HINT_TOLERANCE = 30
 
 const sampleTerrainLine = (
   x0, y0, x1, y1,
   viewer, fallbackZ, bbMinZ, bbMaxZ,
   zOffset,
   hintZ0 = null, hintZ1 = null
 ) => {
   const N   = TERRAIN_SEGMENTS
   const pad = 50
 
   const targets = []
   for (let i = 0; i <= N; i++) {
     const t = i / N
     targets.push({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t })
   }
 
   const zArr = sampleAllZ(targets, viewer)
 
   return targets.map((pt, i) => {
     const sampledZ = zArr[i]
     const t        = i / N
 
     // 每个中间点的 hintZ：对两端 GeoJSON 世界 Z 做线性插值
     const hintZ = (hintZ0 != null && hintZ1 != null)
       ? hintZ0 + (hintZ1 - hintZ0) * t
       : null
 
     // ① 点云采样成功 → 校验是否合理（防止采到错误节点）
     if (sampledZ != null) {
       if (hintZ != null && Math.abs(sampledZ - hintZ) > HINT_TOLERANCE) {
         // 采样值偏离太大，改用 hintZ
         return new THREE.Vector3(pt.x, pt.y, hintZ + zOffset)
       }
       return new THREE.Vector3(pt.x, pt.y, sampledZ + zOffset)
     }
 
     // ② 采样失败 → 用 hintZ（需在世界坐标包围盒范围内）
     if (hintZ != null && hintZ >= bbMinZ - pad && hintZ <= bbMaxZ + pad) {
       return new THREE.Vector3(pt.x, pt.y, hintZ + zOffset)
     }
 
     // ③ 最终兜底
     return new THREE.Vector3(pt.x, pt.y, fallbackZ + zOffset)
   })
 }
 
 // ─────────────────────────────────────────────────────────────
 // 自定义只读端点标记
 // ─────────────────────────────────────────────────────────────
 
 const _endpointGeom = new THREE.SphereGeometry(0.12, 8, 6)
 
 const addEndpointMarkers = (p0, p1, color, scene) => {
   const makeMesh = (pos) => {
     const m = new THREE.Mesh(
       _endpointGeom,
       new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.95 }),
     )
     m.position.copy(pos)
     m.renderOrder = 10
     return m
   }
   const m0 = makeMesh(p0)
   const m1 = makeMesh(p1)
   scene.add(m0)
   scene.add(m1)
   return [m0, m1]
 }
 
 // ─────────────────────────────────────────────────────────────
 // Potree.Measure 构建（主函数）
 // ─────────────────────────────────────────────────────────────
 
 /**
  * 从 GeoJSON 构建宽度线集合。
  *
  * @param {object}  geojson
  * @param {object}  viewer
  * @param {number}  fallbackZ    完全失败时备用 Z（应为世界坐标 Z）
  * @param {number}  lineWidth    像素线宽，默认 3
  * @param {number}  zOffset      贴地偏移（m），默认 0.5
  * @param {boolean} debugCRS     是否打印坐标系诊断
  * @returns {Array}
  */
 export const buildWidthMeasures = (
   geojson,
   viewer,
   fallbackZ = 0,
   lineWidth = 3,
   zOffset = 0.5,
   debugCRS = false,
 ) => {
   if (typeof Potree === 'undefined' || !Potree.Measure) {
     console.warn('[buildWidthMeasures] Potree.Measure 不可用')
     return []
   }
   if (!geojson?.features?.length) return []
 
   const pc = viewer.scene.pointclouds[0]
 
   // ⚠️ 关键修正：将 Potree 本地坐标包围盒转为世界坐标，
   //    才能和 GeoJSON hintZ（世界坐标）正确比较。
   const worldBb   = getWorldBoundingBox(pc)
   const bbMinZ    = worldBb?.min?.z ?? (fallbackZ - 200)
   const bbMaxZ    = worldBb?.max?.z ?? (fallbackZ + 200)
   const bbCenterZ = (bbMinZ + bbMaxZ) * 0.5
 
   if (debugCRS) {
     console.log('[buildWidthMeasures] 世界坐标包围盒 Z 范围:', bbMinZ.toFixed(2), '~', bbMaxZ.toFixed(2))
     const first = geojson.features[0]?.geometry?.coordinates?.[0]
     if (first) {
       console.log('[buildWidthMeasures] 第一个 hintZ:', first[2], '  在范围内?', first[2] >= bbMinZ - 50 && first[2] <= bbMaxZ + 50)
       diagnoseCRS(viewer, first[0], first[1])
     }
   }
 
   const threeScene = viewer.scene.scene
   const measures   = []
 
   for (const feature of geojson.features) {
     const coords = feature.geometry?.coordinates
     if (!coords || coords.length < 2) continue
 
     const props    = feature.properties ?? {}
     const colorStr = props.color ?? '#00FF00'
     const color    = new THREE.Color(colorStr)
 
     const [x0, y0, geoZ0 = null] = coords[0]
     const [x1, y1, geoZ1 = null] = coords[1]
 
     const pts = sampleTerrainLine(
       x0, y0, x1, y1,
       viewer,
       bbCenterZ, bbMinZ, bbMaxZ,
       zOffset,
       geoZ0, geoZ1,
     )
 
     const measure = new Potree.Measure()
     measure.name            = `width_measure_${props.surveypointName}`
     measure.showDistances   = false
     measure.showArea        = false
     measure.showAngles      = false
     measure.showCoordinates = false
     measure.showEdges       = true
     measure.closed          = false
     measure.color           = color
 
     for (const pt of pts) measure.addMarker(pt)
 
     for (const edge of measure.edges ?? []) {
       if (!edge.material) continue
       edge.material.color     = color
       edge.material.linewidth = lineWidth
     }
 
     for (const sphere of measure.spheres ?? []) {
       sphere.visible = false
     }
 
     const endMarkers = addEndpointMarkers(pts[0], pts[pts.length - 1], color, threeScene)
 
     measure.userData = {
       featureProps:     props,
       featureType:      'width',
       _endpointMarkers: endMarkers,
     }
 
     viewer.scene.addMeasurement(measure)
     measures.push(measure)
   }
 
   return measures
 }
 
 // ─────────────────────────────────────────────────────────────
 // 生命周期管理
 // ─────────────────────────────────────────────────────────────
 
 export const disposeWidthMeasures = (measures, viewer) => {
   if (!measures?.length) return
   const threeScene = viewer?.scene?.scene
   for (const m of measures) {
     const markers = m.userData?._endpointMarkers
     if (markers?.length && threeScene) {
       for (const mesh of markers) {
         threeScene.remove(mesh)
         mesh.material?.dispose()
       }
     }
     viewer?.scene?.removeMeasurement?.(m)
   }
   measures.length = 0
 }
 
 // ─────────────────────────────────────────────────────────────
 // 点击拾取
 // ─────────────────────────────────────────────────────────────
 
 export const hitTestWidthMeasures = (measures, mouseX, mouseY, camera, rect) => {
   if (!measures?.length) return null
 
   const raycaster = new THREE.Raycaster()
   raycaster.params.Line2 = { threshold: 0.5 }
   raycaster.setFromCamera(
     { x: (mouseX / rect.width) * 2 - 1, y: -(mouseY / rect.height) * 2 + 1 },
     camera,
   )
 
   for (const m of measures) {
     if (raycaster.intersectObjects(m.edges ?? [], false).length)
       return m.userData?.featureProps ?? null
     const endMarkers = m.userData?._endpointMarkers ?? []
     if (raycaster.intersectObjects(endMarkers, false).length)
       return m.userData?.featureProps ?? null
   }
   return null
 }
 