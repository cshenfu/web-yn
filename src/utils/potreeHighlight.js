/**
 * potreeEarthworkOverlayUtils.js
 * 填挖方区域 Overlay Canvas 可视化工具
 *
 * ── 渲染策略（独立 Overlay Canvas）──────────────────────────
 * Potree 的 EDL 合成器在 Three.js scene 渲染完成后把点云像素覆盖在上面，
 * 因此直接加到 viewer.scene.scene 的面片无法突破点云遮挡。
 *
 * 解决方案：
 *   1. 新建一个 transparent canvas，用 CSS absolute 叠在 Potree canvas 上方
 *   2. 用独立的 THREE.WebGLRenderer 渲染面片到这个 canvas
 *   3. 与 Potree 的 WebGL context 完全隔离，不受其渲染管线影响
 *   4. pointer-events: none，不影响 Potree 的鼠标交互
 *
 * ── 大坐标精度 ────────────────────────────────────────────────
 * mesh.position = ring[0]（大坐标），顶点为相对偏移（小坐标）
 * frustumCulled = false 防止 EPSG:4543 大坐标触发视锥剔除误判
 *
 * ── 三角剖分 ──────────────────────────────────────────────────
 * 内联 Earcut (mapbox/earcut 2.2.2, MIT)
 *
 * ── 用法 ──────────────────────────────────────────────────────
 * import { buildEarthworkMeshes, disposeEarthworkMeshes } from '@/utils/potreeEarthworkOverlayUtils.js'
 *
 * // 加载
 * const earthData = _normalizeEarthwork(RAW_DATA)
 * earthworkObjects = buildEarthworkMeshes(earthData.cutFillZones, viewer, {
 *   onZoneClick: (zone, screenX, screenY) => { ... }
 * })
 *
 * // 卸载
 * disposeEarthworkMeshes(earthworkObjects, viewer)
 */

 import * as THREE from 'three'

 const Z_OFFSET = 0.3
 
 // ── 模块级 Overlay 状态 ────────────────────────────────────────
 let _overlayRenderer = null
 let _overlayCanvas   = null
 let _overlayScene    = null
 let _rafId           = null
 let _resizeObserver  = null
 let _clickHandler    = null
 let _raycaster       = null
 
 // ─────────────────────────────────────────────────────────────
 // Earcut (mapbox/earcut 2.2.2, MIT License) — 直接内联
 // ─────────────────────────────────────────────────────────────
 
 function earcut(data, holeIndices, dim) {
   dim = dim || 2
   const hasHoles = holeIndices && holeIndices.length
   const outerLen = hasHoles ? holeIndices[0] * dim : data.length
   let outerNode = _linkedList(data, 0, outerLen, dim, true)
   const triangles = []
   if (!outerNode || outerNode.next === outerNode.prev) return triangles
   let minX, minY, maxX, maxY, x, y, invSize
   if (hasHoles) outerNode = _eliminateHoles(data, holeIndices, outerNode, dim)
   if (data.length > 80 * dim) {
     minX = maxX = data[0]; minY = maxY = data[1]
     for (let i = dim; i < outerLen; i += dim) {
       x = data[i]; y = data[i + 1]
       if (x < minX) minX = x; if (y < minY) minY = y
       if (x > maxX) maxX = x; if (y > maxY) maxY = y
     }
     invSize = Math.max(maxX - minX, maxY - minY)
     invSize = invSize !== 0 ? 1 / invSize : 0
   }
   _earcutLinked(outerNode, triangles, dim, minX, minY, invSize)
   return triangles
 }
 function _linkedList(data, start, end, dim, clockwise) {
   let i, last
   if (clockwise === (_earcutSignedArea(data, start, end, dim) > 0)) {
     for (i = start; i < end; i += dim) last = _insertNode(i, data[i], data[i + 1], last)
   } else {
     for (i = end - dim; i >= start; i -= dim) last = _insertNode(i, data[i], data[i + 1], last)
   }
   if (last && _eqNode(last, last.next)) { _removeNode(last); last = last.next }
   return last
 }
 function _filterPoints(start, end) {
   if (!start) return start
   if (!end) end = start
   let p = start, again
   do {
     again = false
     if (!p.steiner && (_eqNode(p, p.next) || _area(p.prev, p, p.next) === 0)) {
       _removeNode(p); p = end = p.prev
       if (p === p.next) break
       again = true
     } else { p = p.next }
   } while (again || p !== end)
   return end
 }
 function _earcutLinked(ear, triangles, dim, minX, minY, invSize, pass) {
   if (!ear) return
   if (!pass && invSize) _indexCurve(ear, minX, minY, invSize)
   let stop = ear, prev, next
   while (ear.prev !== ear.next) {
     prev = ear.prev; next = ear.next
     if (invSize ? _isEarHashed(ear, minX, minY, invSize) : _isEar(ear)) {
       triangles.push(prev.i / dim); triangles.push(ear.i / dim); triangles.push(next.i / dim)
       _removeNode(ear); ear = next.next; stop = next.next; continue
     }
     ear = next
     if (ear === stop) {
       if (!pass) { _earcutLinked(_filterPoints(ear), triangles, dim, minX, minY, invSize, 1) }
       else if (pass === 1) {
         ear = _cureLocalIntersections(_filterPoints(ear), triangles, dim)
         _earcutLinked(ear, triangles, dim, minX, minY, invSize, 2)
       } else if (pass === 2) { _splitEarcut(ear, triangles, dim, minX, minY, invSize) }
       break
     }
   }
 }
 function _isEar(ear) {
   const a = ear.prev, b = ear, c = ear.next
   if (_area(a, b, c) >= 0) return false
   let p = ear.next.next
   while (p !== ear.prev) {
     if (_pointInTriangle(a.x, a.y, b.x, b.y, c.x, c.y, p.x, p.y) && _area(p.prev, p, p.next) >= 0) return false
     p = p.next
   }
   return true
 }
 function _isEarHashed(ear, minX, minY, invSize) {
   const a = ear.prev, b = ear, c = ear.next
   if (_area(a, b, c) >= 0) return false
   const minTX = a.x < b.x ? (a.x < c.x ? a.x : c.x) : (b.x < c.x ? b.x : c.x)
   const minTY = a.y < b.y ? (a.y < c.y ? a.y : c.y) : (b.y < c.y ? b.y : c.y)
   const maxTX = a.x > b.x ? (a.x > c.x ? a.x : c.x) : (b.x > c.x ? b.x : c.x)
   const maxTY = a.y > b.y ? (a.y > c.y ? a.y : c.y) : (b.y > c.y ? b.y : c.y)
   const minZ = _zOrder(minTX, minTY, minX, minY, invSize)
   const maxZ = _zOrder(maxTX, maxTY, minX, minY, invSize)
   let p = ear.prevZ, n = ear.nextZ
   while (p && p.z >= minZ && n && n.z <= maxZ) {
     if (p !== ear.prev && p !== ear.next && _pointInTriangle(a.x, a.y, b.x, b.y, c.x, c.y, p.x, p.y) && _area(p.prev, p, p.next) >= 0) return false
     p = p.prevZ
     if (n !== ear.prev && n !== ear.next && _pointInTriangle(a.x, a.y, b.x, b.y, c.x, c.y, n.x, n.y) && _area(n.prev, n, n.next) >= 0) return false
     n = n.nextZ
   }
   while (p && p.z >= minZ) {
     if (p !== ear.prev && p !== ear.next && _pointInTriangle(a.x, a.y, b.x, b.y, c.x, c.y, p.x, p.y) && _area(p.prev, p, p.next) >= 0) return false
     p = p.prevZ
   }
   while (n && n.z <= maxZ) {
     if (n !== ear.prev && n !== ear.next && _pointInTriangle(a.x, a.y, b.x, b.y, c.x, c.y, n.x, n.y) && _area(n.prev, n, n.next) >= 0) return false
     n = n.nextZ
   }
   return true
 }
 function _cureLocalIntersections(start, triangles, dim) {
   let p = start
   do {
     const a = p.prev, b = p.next.next
     if (!_eqNode(a, b) && _intersects(a, p, p.next, b) && _locallyInside(a, b) && _locallyInside(b, a)) {
       triangles.push(a.i / dim); triangles.push(p.i / dim); triangles.push(b.i / dim)
       _removeNode(p); _removeNode(p.next); p = start = b
     }
     p = p.next
   } while (p !== start)
   return _filterPoints(p)
 }
 function _splitEarcut(start, triangles, dim, minX, minY, invSize) {
   let a = start
   do {
     let b = a.next.next
     while (b !== a.prev) {
       if (a.i !== b.i && _isValidDiagonal(a, b)) {
         let c = _splitPolygon(a, b)
         a = _filterPoints(a, a.next); c = _filterPoints(c, c.next)
         _earcutLinked(a, triangles, dim, minX, minY, invSize)
         _earcutLinked(c, triangles, dim, minX, minY, invSize)
         return
       }
       b = b.next
     }
     a = a.next
   } while (a !== start)
 }
 function _eliminateHoles(data, holeIndices, outerNode, dim) {
   const queue = []
   for (let i = 0, len = holeIndices.length; i < len; i++) {
     const start = holeIndices[i] * dim
     const end = i < len - 1 ? holeIndices[i + 1] * dim : data.length
     const list = _linkedList(data, start, end, dim, false)
     if (list === list.next) list.steiner = true
     queue.push(_getLeftmost(list))
   }
   queue.sort((a, b) => a.x - b.x)
   for (let i = 0; i < queue.length; i++) {
     _eliminateHole(queue[i], outerNode)
     outerNode = _filterPoints(outerNode, outerNode.next)
   }
   return outerNode
 }
 function _eliminateHole(hole, outerNode) {
   outerNode = _findHoleBridge(hole, outerNode)
   if (outerNode) {
     const b = _splitPolygon(outerNode, hole)
     _filterPoints(outerNode, outerNode.next)
     _filterPoints(b, b.next)
   }
 }
 function _findHoleBridge(hole, outerNode) {
   let p = outerNode
   const hx = hole.x, hy = hole.y
   let qx = -Infinity, m
   do {
     if (hy <= p.y && hy >= p.next.y && p.next.y !== p.y) {
       const x = p.x + (hy - p.y) * (p.next.x - p.x) / (p.next.y - p.y)
       if (x <= hx && x > qx) {
         qx = x
         if (x === hx) { if (hy === p.y) return p; if (hy === p.next.y) return p.next }
         m = p.x < p.next.x ? p : p.next
       }
     }
     p = p.next
   } while (p !== outerNode)
   if (!m) return null
   if (hx === qx) return m
   const stop = m, mx = m.x, my = m.y
   let tanMin = Infinity, tan
   p = m
   do {
     if (hx >= p.x && p.x >= mx && hx !== p.x &&
       _pointInTriangle(hy < my ? hx : qx, hy, mx, my, hy < my ? qx : hx, hy, p.x, p.y)) {
       tan = Math.abs(hy - p.y) / (hx - p.x)
       if (_locallyInside(p, hole) && (tan < tanMin || (tan === tanMin && (p.x > m.x || (p.x === m.x && _sectorContainsSector(m, p)))))) {
         m = p; tanMin = tan
       }
     }
     p = p.next
   } while (p !== stop)
   return m
 }
 function _sectorContainsSector(m, p) { return _area(m.prev, m, p.prev) < 0 && _area(p.next, m, m.next) < 0 }
 function _indexCurve(start, minX, minY, invSize) {
   let p = start
   do {
     if (p.z === null) p.z = _zOrder(p.x, p.y, minX, minY, invSize)
     p.prevZ = p.prev; p.nextZ = p.next; p = p.next
   } while (p !== start)
   p.prevZ.nextZ = null; p.prevZ = null
   _sortLinked(p)
 }
 function _sortLinked(list) {
   let i, p, q, e, tail, numMerges, pSize, qSize, inSize = 1
   do {
     p = list; list = null; tail = null; numMerges = 0
     while (p) {
       numMerges++; q = p; pSize = 0
       for (i = 0; i < inSize; i++) { pSize++; q = q.nextZ; if (!q) break }
       qSize = inSize
       while (pSize > 0 || (qSize > 0 && q)) {
         if (pSize !== 0 && (qSize === 0 || !q || p.z <= q.z)) { e = p; p = p.nextZ; pSize-- }
         else { e = q; q = q.nextZ; qSize-- }
         if (tail) tail.nextZ = e; else list = e
         e.prevZ = tail; tail = e
       }
       p = q
     }
     tail.nextZ = null; inSize *= 2
   } while (numMerges > 1)
   return list
 }
 function _zOrder(x, y, minX, minY, invSize) {
   x = 32767 * (x - minX) * invSize; y = 32767 * (y - minY) * invSize
   x = (x | (x << 8)) & 0x00FF00FF; x = (x | (x << 4)) & 0x0F0F0F0F
   x = (x | (x << 2)) & 0x33333333; x = (x | (x << 1)) & 0x55555555
   y = (y | (y << 8)) & 0x00FF00FF; y = (y | (y << 4)) & 0x0F0F0F0F
   y = (y | (y << 2)) & 0x33333333; y = (y | (y << 1)) & 0x55555555
   return x | (y << 1)
 }
 function _getLeftmost(start) {
   let p = start, leftmost = start
   do { if (p.x < leftmost.x || (p.x === leftmost.x && p.y < leftmost.y)) leftmost = p; p = p.next } while (p !== start)
   return leftmost
 }
 function _pointInTriangle(ax, ay, bx, by, cx, cy, px, py) {
   return (cx - px) * (ay - py) - (ax - px) * (cy - py) >= 0 &&
     (ax - px) * (by - py) - (bx - px) * (ay - py) >= 0 &&
     (bx - px) * (cy - py) - (cx - px) * (by - py) >= 0
 }
 function _isValidDiagonal(a, b) {
   return a.next.i !== b.i && a.prev.i !== b.i && !_intersectsPolygon(a, b) &&
     (_locallyInside(a, b) && _locallyInside(b, a) && _middleInside(a, b) &&
     (_area(a.prev, a, b.prev) || _area(a, b.prev, b)) ||
     _eqNode(a, b) && _area(a.prev, a, a.next) > 0 && _area(b.prev, b, b.next) > 0)
 }
 function _area(p, q, r) { return (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y) }
 function _eqNode(p1, p2) { return p1.x === p2.x && p1.y === p2.y }
 function _intersects(p1, q1, p2, q2) {
   const o1 = _sign(_area(p1, q1, p2)), o2 = _sign(_area(p1, q1, q2))
   const o3 = _sign(_area(p2, q2, p1)), o4 = _sign(_area(p2, q2, q1))
   if (o1 !== o2 && o3 !== o4) return true
   if (o1 === 0 && _onSegment(p1, p2, q1)) return true
   if (o2 === 0 && _onSegment(p1, q2, q1)) return true
   if (o3 === 0 && _onSegment(p2, p1, q2)) return true
   if (o4 === 0 && _onSegment(p2, q1, q2)) return true
   return false
 }
 function _onSegment(p, q, r) {
   return q.x <= Math.max(p.x, r.x) && q.x >= Math.min(p.x, r.x) &&
     q.y <= Math.max(p.y, r.y) && q.y >= Math.min(p.y, r.y)
 }
 function _sign(num) { return num > 0 ? 1 : num < 0 ? -1 : 0 }
 function _intersectsPolygon(a, b) {
   let p = a
   do {
     if (p.i !== a.i && p.next.i !== a.i && p.i !== b.i && p.next.i !== b.i && _intersects(p, p.next, a, b)) return true
     p = p.next
   } while (p !== a)
   return false
 }
 function _locallyInside(a, b) {
   return _area(a.prev, a, a.next) < 0
     ? _area(a, b, a.next) >= 0 && _area(a, a.prev, b) >= 0
     : _area(a, b, a.prev) < 0 || _area(a, a.next, b) < 0
 }
 function _middleInside(a, b) {
   let p = a, inside = false
   const px = (a.x + b.x) / 2, py = (a.y + b.y) / 2
   do {
     if ((p.y > py) !== (p.next.y > py) && p.next.y !== p.y &&
       (px < (p.next.x - p.x) * (py - p.y) / (p.next.y - p.y) + p.x))
       inside = !inside
     p = p.next
   } while (p !== a)
   return inside
 }
 function _splitPolygon(a, b) {
   const a2 = new _Node(a.i, a.x, a.y), b2 = new _Node(b.i, b.x, b.y)
   const an = a.next, bp = b.prev
   a.next = b; b.prev = a; a2.next = an; an.prev = a2
   b2.next = a2; a2.prev = b2; bp.next = b2; b2.prev = bp
   return b2
 }
 function _insertNode(i, x, y, last) {
   const p = new _Node(i, x, y)
   if (!last) { p.prev = p; p.next = p }
   else { p.next = last.next; p.prev = last; last.next.prev = p; last.next = p }
   return p
 }
 function _removeNode(p) {
   p.next.prev = p.prev; p.prev.next = p.next
   if (p.prevZ) p.prevZ.nextZ = p.nextZ
   if (p.nextZ) p.nextZ.prevZ = p.prevZ
 }
 function _Node(i, x, y) {
   this.i = i; this.x = x; this.y = y
   this.prev = null; this.next = null
   this.z = null; this.prevZ = null; this.nextZ = null
   this.steiner = false
 }
 function _earcutSignedArea(data, start, end, dim) {
   let sum = 0
   for (let i = start, j = end - dim; i < end; i += dim) {
     sum += (data[j] - data[i]) * (data[i + 1] + data[j + 1])
     j = i
   }
   return sum
 }
 
 // ─────────────────────────────────────────────────────────────
 // Overlay Canvas 管理
 // ─────────────────────────────────────────────────────────────
 
 function _initOverlay(viewer) {
   if (_overlayRenderer) return
 
   const potreeCanvas = viewer.renderer.domElement
   const container    = potreeCanvas.parentElement
   if (!container) return
 
   _overlayCanvas = document.createElement('canvas')
   Object.assign(_overlayCanvas.style, {
     position:      'absolute',
     top:           '0',
     left:          '0',
     width:         '100%',
     height:        '100%',
     pointerEvents: 'none',
     zIndex:        '5',
   })
   container.appendChild(_overlayCanvas)
 
   _overlayRenderer = new THREE.WebGLRenderer({
     canvas:    _overlayCanvas,
     alpha:     true,
     antialias: true,
   })
   _overlayRenderer.setPixelRatio(window.devicePixelRatio)
   _overlayRenderer.setClearColor(0x000000, 0)
 
   _overlayScene = new THREE.Scene()
 
   const syncSize = () => {
     if (!_overlayRenderer) return
     const w = potreeCanvas.clientWidth
     const h = potreeCanvas.clientHeight
     _overlayRenderer.setSize(w, h, false)
   }
   syncSize()
   _resizeObserver = new ResizeObserver(syncSize)
   _resizeObserver.observe(potreeCanvas)
 }
 
 function _startRenderLoop(viewer) {
   if (_rafId != null) return
 
   const tick = () => {
     _rafId = requestAnimationFrame(tick)
     if (!_overlayRenderer || !_overlayScene || !viewer?.scene) return
     const cam = viewer.scene.getActiveCamera?.() ?? viewer.scene.camera
     if (!cam) return
     cam.updateMatrixWorld(true)
     _overlayRenderer.render(_overlayScene, cam)
   }
 
   _rafId = requestAnimationFrame(tick)
 }
 
 function _destroyOverlay() {
   if (_rafId != null) { cancelAnimationFrame(_rafId); _rafId = null }
   _resizeObserver?.disconnect(); _resizeObserver = null
   if (_overlayRenderer) { _overlayRenderer.dispose(); _overlayRenderer = null }
   if (_overlayCanvas)   { _overlayCanvas.parentElement?.removeChild(_overlayCanvas); _overlayCanvas = null }
   _overlayScene = null
 }
 
 // ─────────────────────────────────────────────────────────────
 // 几何体构建
 // ─────────────────────────────────────────────────────────────
 
 function buildPolygonGeometry(ring, origin) {
   const ox = origin[0]
   const oy = origin[1]
   const oz = origin[2] ?? 0
 
   const first    = ring[0]
   const last     = ring[ring.length - 1]
   const isClosed = last[0] === first[0] && last[1] === first[1]
   const openRing = isClosed ? ring.slice(0, -1) : ring
 
   if (openRing.length < 3) return null
 
   const coords2D = []
   for (const pt of openRing) {
     coords2D.push(pt[0] - ox, pt[1] - oy)
   }
 
   const indices = earcut(coords2D, null, 2)
   if (!indices.length) return null
 
   const triCount  = indices.length / 3
   const positions = new Float32Array(triCount * 9)
 
   for (let t = 0; t < triCount; t++) {
     for (let v = 0; v < 3; v++) {
       const vi   = indices[t * 3 + v]
       const base = t * 9 + v * 3
       positions[base]     = openRing[vi][0] - ox
       positions[base + 1] = openRing[vi][1] - oy
       positions[base + 2] = (openRing[vi][2] ?? 0) - oz + Z_OFFSET
     }
   }
 
   const geometry = new THREE.BufferGeometry()
   geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
   return geometry
 }
 
 // ─────────────────────────────────────────────────────────────
 // 填挖方颜色配置（可被 zone.color 字段覆盖）
 // ─────────────────────────────────────────────────────────────
 
 export const ZONE_STYLE = {
   cut:  { color: '#4B7BFF', opacity: 0.45 },
   fill: { color: '#E8A838', opacity: 0.45 },
 }
 
 // ─────────────────────────────────────────────────────────────
 // 公开 API
 // ─────────────────────────────────────────────────────────────
 
 /**
  * 构建填挖方面网格，渲染到独立 overlay canvas（始终在点云之上）。
  * 点击面片时触发 onZoneClick(zone, screenX, screenY) 回调。
  *
  * @param {Array}    cutFillZones            - _normalizeEarthwork 返回的 cutFillZones 数组
  *                                             每项结构：{ id, type, label, color, area, geometry: { type, coordinates } }
  * @param {object}   viewer                  - Potree Viewer 实例
  * @param {object}   [options]
  * @param {Function} [options.onZoneClick]   - 点击回调，参数 (zone, screenX, screenY)
  * @returns {Array}  objects                 - 用于后续 disposeEarthworkMeshes 的对象数组
  */
 export function buildEarthworkMeshes(cutFillZones, viewer, { onZoneClick } = {}) {
   if (!viewer || !cutFillZones?.length) return []
 
   _initOverlay(viewer)
   if (!_overlayScene) return []
 
   const objects = []
 
   for (const zone of cutFillZones) {
     const coords = zone.geometry?.coordinates
     if (!coords) continue
 
     // 兼容 Polygon（[[pts]]）和 MultiPolygon（[[[pts]]]）
     // 判断依据：coords[0][0][0] 是数字 → Polygon；coords[0][0][0][0] 是数字 → MultiPolygon
     const isMulti = typeof coords?.[0]?.[0]?.[0]?.[0] === 'number'
     const polygons = isMulti ? coords : [coords]
 
     const style    = ZONE_STYLE[zone.type] ?? { color: '#FF8800', opacity: 0.6 }
     const colorHex = zone.color ?? style.color
     const opacity  = style.opacity
 
     for (const polyRings of polygons) {
       const ring = polyRings[0]
       if (!ring?.length) continue
 
       const origin   = ring[0]
       const geometry = buildPolygonGeometry(ring, origin)
       if (!geometry) continue
 
       const material = new THREE.MeshBasicMaterial({
         color:       new THREE.Color(colorHex),
         side:        THREE.DoubleSide,
         transparent: true,
         opacity,
         depthWrite:  false,
         depthTest:   false,
       })
 
       const mesh = new THREE.Mesh(geometry, material)
       mesh.position.set(origin[0], origin[1], origin[2] ?? 0)
       mesh.frustumCulled = false
 
       _overlayScene.add(mesh)
       objects.push({ mesh, geometry, material, zone })
     }
   }
 
   _startRenderLoop(viewer)
 
   // ── 点击检测（监听 Potree canvas，overlay canvas 是 pointer-events:none）──
   if (typeof onZoneClick === 'function') {
     _raycaster = new THREE.Raycaster()
     const potreeCanvas = viewer.renderer.domElement
 
     _clickHandler = (e) => {
       const rect = potreeCanvas.getBoundingClientRect()
       const x =  ((e.clientX - rect.left) / rect.width)  * 2 - 1
       const y = -((e.clientY - rect.top)  / rect.height) * 2 + 1
 
       const cam = viewer.scene.getActiveCamera?.() ?? viewer.scene.camera
       if (!cam) return
 
       _raycaster.setFromCamera({ x, y }, cam)
 
       const meshes     = objects.map(o => o.mesh).filter(Boolean)
       const intersects = _raycaster.intersectObjects(meshes, false)
 
       if (intersects.length > 0) {
         const hit = intersects[0]
         const obj = objects.find(o => o.mesh === hit.object)
         if (obj?.zone) {
           onZoneClick(obj.zone, e.clientX, e.clientY)
         }
       }
     }
 
     potreeCanvas.addEventListener('click', _clickHandler)
   }
 
   return objects
 }
 
 /**
  * 销毁所有填挖方面网格，释放 GPU 资源，移除点击监听
  * @param {Array}  objects - buildEarthworkMeshes 返回的数组
  * @param {object} viewer  - Potree Viewer 实例
  */
 export function disposeEarthworkMeshes(objects, viewer) {
   if (_clickHandler && viewer?.renderer?.domElement) {
     viewer.renderer.domElement.removeEventListener('click', _clickHandler)
     _clickHandler = null
     _raycaster    = null
   }
 
   if (!Array.isArray(objects)) return
   for (const { mesh, geometry, material } of objects) {
     _overlayScene?.remove(mesh)
     geometry?.dispose()
     material?.dispose()
   }
 
   if (!_overlayScene || _overlayScene.children.length === 0) {
     _destroyOverlay()
   }
 }
 