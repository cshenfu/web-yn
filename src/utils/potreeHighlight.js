// potreeHighlight.js

const _state     = new Map()   // name → { volume, overlay }
const _patched   = new WeakSet()

function _ensureHighlightUniforms(pc, color, opacity) {
  const proto = Object.getPrototypeOf(pc.material)
  if (!_patched.has(proto)) {
    const orig = proto.updateShaderSource
    if (typeof orig === 'function') {
      proto.updateShaderSource = function () {
        orig.call(this)
        if (this._hlColor   !== undefined) this.highlightColor   = this._hlColor
        if (this._hlOpacity !== undefined) this.highlightOpacity = this._hlOpacity
      }
    }
    _patched.add(proto)
  }
  pc.material._hlColor   = color
  pc.material._hlOpacity = opacity
}

// ─── 2D 边框叠加层 ───────────────────────────────────────────
function _createBorderOverlay({ viewer, THREE, points, color }) {
  const renderEl = viewer.renderer.domElement
  const parent   = renderEl.parentElement
  if (!parent) return null

  if (getComputedStyle(parent).position === 'static') {
    parent.style.position = 'relative'
  }

  const oc = document.createElement('canvas')
  oc.style.cssText = `
    position: absolute; inset: 0;
    width: 100%; height: 100%;
    pointer-events: none;
    z-index: 10;
  `
  // 把 hex color 转成 CSS rgb
  const r = (color >> 16) & 255
  const g = (color >> 8)  & 255
  const b =  color        & 255
  const cssColor = `rgb(${r},${g},${b})`

  const sync = () => {
    oc.width  = renderEl.clientWidth
    oc.height = renderEl.clientHeight
  }
  sync()

  parent.appendChild(oc)
  const ctx = oc.getContext('2d')

  // 从 points 提取世界坐标（保留 Z）
  const worldPts = points.map((p) => {
    if (Array.isArray(p)) return { x: p[0], y: p[1], z: p[2] ?? 0 }
    return { x: p.x, y: p.y, z: p.z ?? 0 }
  })

  const vec = new THREE.Vector3()
  let rafId = null

  const draw = () => {
    sync()
    const w = oc.width
    const h = oc.height
    ctx.clearRect(0, 0, w, h)

    const cam = viewer.scene.getActiveCamera()
    ctx.beginPath()
    let first = true

    for (const { x, y, z } of worldPts) {
      vec.set(x, y, z).project(cam)
      if (vec.z > 1 || vec.z < -1) { first = true; continue }  // 超出视锥跳过

      const sx = ((vec.x + 1) / 2) * w
      const sy = ((-vec.y + 1) / 2) * h

      if (first) { ctx.moveTo(sx, sy); first = false }
      else        ctx.lineTo(sx, sy)
    }

    ctx.closePath()
    ctx.strokeStyle = cssColor
    ctx.lineWidth   = 2
    ctx.setLineDash([])
    ctx.stroke()

    rafId = requestAnimationFrame(draw)
  }
  draw()

  const ro = new ResizeObserver(sync)
  ro.observe(renderEl)

  return {
    destroy() {
      cancelAnimationFrame(rafId)
      ro.disconnect()
      oc.remove()
    },
  }
}

// ─────────────────────────────────────────────────────────────
//  addPolygonHighlight
// ─────────────────────────────────────────────────────────────
export function addPolygonHighlight({
  viewer,
  THREE,
  points,
  color        = 0x00ff00,
  opacity      = 0.8,
  borderColor  = null,
  showBorder   = true,
  name         = 'highlight',
  targetClouds = null,
}) {
  if (!viewer || !THREE || !points?.length || points.length < 3) {
    console.error('[highlight] points 至少需要 3 个点')
    return null
  }

  removePolygonHighlight({ viewer, name })

  const getXY = (p) => Array.isArray(p)
    ? { x: p[0], y: p[1] }
    : { x: p.x,  y: p.y  }

  // ── 正交相机 ─────────────────────────────────────────────
  let minX = Infinity, maxX = -Infinity
  let minY = Infinity, maxY = -Infinity
  for (const p of points) {
    const { x, y } = getXY(p)
    if (x < minX) minX = x;  if (x > maxX) maxX = x
    if (y < minY) minY = y;  if (y > maxY) maxY = y
  }
  const pad = Math.max(maxX - minX, maxY - minY) * 0.01 || 1
  minX -= pad; maxX += pad
  minY -= pad; maxY += pad

  const cx = (minX + maxX) / 2,  cy = (minY + maxY) / 2
  const hw = (maxX - minX) / 2,  hh = (maxY - minY) / 2

  const cam = new THREE.OrthographicCamera(-hw, hw, hh, -hh, -1e6, 1e6)
  cam.position.set(cx, cy, 0)
  cam.up.set(0, 1, 0)
  cam.lookAt(new THREE.Vector3(cx, cy, -1))
  cam.updateMatrixWorld()
  cam.updateProjectionMatrix()
  cam.matrixWorldInverse.copy(cam.matrixWorld).invert()

  // ── PolygonClipVolume ────────────────────────────────────
  const volume = new Potree.PolygonClipVolume(cam)
  volume.name = name

  for (const p of points) {
    const { x, y } = getXY(p)
    const v = new THREE.Vector3(x, y, 0)
      .applyMatrix4(cam.matrixWorldInverse)
      .applyMatrix4(cam.projectionMatrix)
    const marker = new THREE.Mesh()
    marker.position.set(v.x, v.y, 0)
    volume.markers.push(marker)
  }
  volume.initialized = true
  viewer.scene.addPolygonClipVolume(volume)

  // ── 2D 边框叠加层 ───────────────────────────────────────
  const overlay = showBorder
    ? _createBorderOverlay({ viewer, THREE, points, color: borderColor ?? color })
    : null

  // ── 高亮点云 ─────────────────────────────────────────────
  const clouds = targetClouds ?? viewer.scene.pointclouds
  const threeColor = new THREE.Color(color)

  clouds.forEach((pc) => {
    pc.material.clipTask         = Potree.ClipTask.HIGHLIGHT
    pc.material.highlightColor   = threeColor
    pc.material.highlightOpacity = opacity
    _ensureHighlightUniforms(pc, threeColor, opacity)
    pc.material.updateShaderSource?.()
    pc.material.needsUpdate = true
  })

  _state.set(name, { volume, overlay, clouds })

  return volume
}

// ─────────────────────────────────────────────────────────────
//  removePolygonHighlight
// ─────────────────────────────────────────────────────────────
export function removePolygonHighlight({ viewer, name = 'highlight' }) {
  if (!viewer) return

  const stored = _state.get(name)
  if (stored) {
    stored.overlay?.destroy()
    viewer.scene.removePolygonClipVolume(stored.volume)
    _state.delete(name)
  }

  if (!viewer.scene.polygonClipVolumes?.length) {
    viewer.scene.pointclouds?.forEach((pc) => {
      pc.material.clipTask      = Potree.ClipTask.NONE
      pc.material._hlColor      = undefined
      pc.material._hlOpacity    = undefined
      pc.material.needsUpdate   = true
    })
  }

}