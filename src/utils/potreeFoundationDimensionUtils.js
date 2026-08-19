import * as THREE from 'three'

let renderer = null
let canvas = null
let scene = null
let raf = null
let resizeObserver = null
let clickHandler = null
let raycaster = null

const init = (viewer) => {
  if (renderer) return
  const potreeCanvas = viewer?.renderer?.domElement
  const container = potreeCanvas?.parentElement
  if (!potreeCanvas || !container) return
  canvas = document.createElement('canvas')
  Object.assign(canvas.style, {
    position: 'absolute', inset: '0', width: '100%', height: '100%',
    pointerEvents: 'none', zIndex: '6',
  })
  container.appendChild(canvas)
  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.setPixelRatio(window.devicePixelRatio)
  renderer.setClearColor(0, 0)
  scene = new THREE.Scene()
  const resize = () => renderer?.setSize(potreeCanvas.clientWidth, potreeCanvas.clientHeight, false)
  resize()
  resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(potreeCanvas)
  const tick = () => {
    raf = requestAnimationFrame(tick)
    const cam = viewer.scene.getActiveCamera?.() ?? viewer.scene.camera
    if (cam && renderer && scene) renderer.render(scene, cam)
  }
  raf = requestAnimationFrame(tick)
}

const line = (a, b, color = 0x1664ff, width = 2) => {
  const g = new THREE.BufferGeometry().setFromPoints([a, b])
  const m = new THREE.LineBasicMaterial({ color, transparent: true, opacity: .95, linewidth: width })
  return { object: new THREE.Line(g, m), geometry: g, material: m }
}

const dot = (p, color = 0x1664ff) => {
  const g = new THREE.SphereGeometry(.18, 12, 8)
  const m = new THREE.MeshBasicMaterial({ color })
  const object = new THREE.Mesh(g, m)
  object.position.copy(p)
  return { object, geometry: g, material: m }
}

const label = (text, color = '#1664ff') => {
  const c = document.createElement('canvas')
  c.width = 256; c.height = 64
  const ctx = c.getContext('2d')
  ctx.font = 'bold 28px Arial'
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 128, 32)
  const texture = new THREE.CanvasTexture(c)
  const m = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false })
  const object = new THREE.Sprite(m)
  object.scale.set(4, 1, 1)
  return { object, material: m, texture }
}

export function buildFoundationDimensionMeshes(features, viewer, { onFeatureClick } = {}) {
  if (!viewer || !features?.length) return []
  init(viewer)
  if (!scene) return []
  const objects = []
  const circle = features.find(f => f.properties?.featureType === 'maximumInscribedCircle')
  const center = features.find(f => f.properties?.featureType === 'circleCenter')
  const radius = features.find(f => f.properties?.featureType === 'radiusLine')
  const height = features.find(f => f.properties?.featureType === 'heightLine')
  if (!circle?.coordinates?.[0]?.length || !center?.coordinates) return []
  const ring = circle.coordinates[0]
  const origin = center.coordinates
  const count = ring.length - 1
  const positions = new Float32Array(count * 9)
  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count
    const base = i * 9
    positions[base] = 0
    positions[base + 1] = 0
    positions[base + 2] = .2
    positions[base + 3] = ring[i][0] - origin[0]
    positions[base + 4] = ring[i][1] - origin[1]
    positions[base + 5] = (ring[i][2] ?? origin[2]) - origin[2] + .2
    positions[base + 6] = ring[next][0] - origin[0]
    positions[base + 7] = ring[next][1] - origin[1]
    positions[base + 8] = (ring[next][2] ?? origin[2]) - origin[2] + .2
  }
  const circleGeometry = new THREE.BufferGeometry()
  circleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const circleMaterial = new THREE.MeshBasicMaterial({
    color: 0x5998ff, transparent: true, opacity: .35, side: THREE.DoubleSide,
    depthWrite: false, depthTest: false,
  })
  const circleMesh = new THREE.Mesh(circleGeometry, circleMaterial)
  circleMesh.position.set(...origin)
  circleMesh.frustumCulled = false
  scene.add(circleMesh)
  objects.push({ object: circleMesh, geometry: circleGeometry, material: circleMaterial, feature: circle })
  const borderPoints = ring.slice(0, -1).map(p => new THREE.Vector3(
    p[0] - origin[0], p[1] - origin[1], (p[2] ?? origin[2]) - origin[2] + .24,
  ))
  const borderGeometry = new THREE.BufferGeometry().setFromPoints(borderPoints)
  const borderMaterial = new THREE.LineBasicMaterial({ color: 0x39d353, transparent: true, opacity: .95 })
  const border = new THREE.LineLoop(borderGeometry, borderMaterial)
  border.position.set(...origin)
  scene.add(border)
  objects.push({ object: border, geometry: borderGeometry, material: borderMaterial })

  const addMeasure = (feature, text, color = 0x1664ff) => {
    if (!feature?.coordinates || feature.coordinates.length < 2) return
    const a = new THREE.Vector3(...feature.coordinates[0])
    const b = new THREE.Vector3(...feature.coordinates[1])
    const l = line(a, b, color)
    scene.add(l.object)
    const da = dot(a, color), db = dot(b, color)
    scene.add(da.object, db.object)
    const mid = a.clone().add(b).multiplyScalar(.5)
    const t = label(text)
    t.object.position.copy(mid)
    scene.add(t.object)
    objects.push(
      { object: l.object, geometry: l.geometry, material: l.material },
      { object: da.object, geometry: da.geometry, material: da.material },
      { object: db.object, geometry: db.geometry, material: db.material },
      { object: t.object, material: t.material, texture: t.texture },
    )
  }
  addMeasure(radius, `R ${radius.properties?.measurement ?? ''}m`)
  addMeasure(height, `H ${height.properties?.measurement ?? ''}m`)
  if (typeof onFeatureClick === 'function') {
    raycaster = new THREE.Raycaster()
    const dom = viewer.renderer.domElement
    clickHandler = e => {
      const r = dom.getBoundingClientRect()
      const ndc = { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }
      const cam = viewer.scene.getActiveCamera?.() ?? viewer.scene.camera
      raycaster.setFromCamera(ndc, cam)
      if (raycaster.intersectObject(circleMesh, false).length) onFeatureClick(circle, e.clientX, e.clientY)
    }
    dom.addEventListener('click', clickHandler)
  }
  return objects
}

export function disposeFoundationDimensionMeshes(objects, viewer) {
  if (clickHandler && viewer?.renderer?.domElement) viewer.renderer.domElement.removeEventListener('click', clickHandler)
  clickHandler = null; raycaster = null
  for (const item of objects ?? []) {
    scene?.remove(item.object)
    item.geometry?.dispose?.()
    item.material?.map?.dispose?.()
    item.material?.dispose?.()
    item.texture?.dispose?.()
  }
  if (scene && scene.children.length === 0) {
    if (raf != null) cancelAnimationFrame(raf)
    resizeObserver?.disconnect()
    renderer?.dispose()
    canvas?.parentElement?.removeChild(canvas)
    renderer = null; canvas = null; scene = null; raf = null; resizeObserver = null
  }
}