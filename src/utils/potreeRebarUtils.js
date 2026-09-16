import * as THREE from 'three'

const REBAR_GREEN = 0x20e06a
const HIT_THRESHOLD_PX = 10

const toVector3 = (coords) => {
  if (!Array.isArray(coords) || coords.length < 3) return null
  const values = coords.slice(0, 3).map(Number)
  if (!values.every(Number.isFinite)) return null
  return new THREE.Vector3(values[0], values[1], values[2])
}

const getWorldPoints = (geometryItem) => {
  const coordinates = geometryItem?.coordinates
  if (!Array.isArray(coordinates)) return []

  // rebar.geometry.coordinates is normally [[x, y, z], ...].
  // Accept one extra nesting level so the helper is safe for GeoJSON-like data.
  const points = Array.isArray(coordinates[0]?.[0])
    ? coordinates[0]
    : coordinates

  return points.map(toVector3).filter(Boolean)
}

/**
 * Create one green THREE.Line per rebar geometry item.
 * The returned records retain the original properties for click popups.
 */
export const buildRebarLines = (geometry = [], viewer, options = {}) => {
  if (!viewer?.scene?.scene || !Array.isArray(geometry)) return []

  const group = new THREE.Group()
  group.name = 'foundation-rebar-lines'
  group.frustumCulled = false
  const records = []
  const material = new THREE.LineBasicMaterial({
    color: options.color ?? REBAR_GREEN,
    transparent: true,
    opacity: options.opacity ?? 1,
    // 与纵断高程的 Cylinder 材质一致：正常参与深度测试，
    // 避免用透明“置顶线”造成视角切换后的排序异常。
    depthTest: true,
    depthWrite: true,
  })

  for (const item of geometry) {
    const points = getWorldPoints(item)
    if (points.length < 2) continue

    const lineGeometry = new THREE.BufferGeometry().setFromPoints(points)
    const line = new THREE.Line(lineGeometry, material)
    // EPSG:4543 坐标值很大，Three.js 默认包围球视锥剔除可能误判。
    line.frustumCulled = false
    group.add(line)

    const center = points.reduce(
      (sum, point) => sum.add(point),
      new THREE.Vector3(),
    ).multiplyScalar(1 / points.length)

    records.push({
      line,
      points,
      center,
      properties: item.properties ?? {},
    })
  }

  if (!records.length) {
    material.dispose()
    return []
  }

  viewer.scene.scene.add(group)
  return [{ group, records, material }]
}

export const disposeRebarLines = (handles = [], viewer) => {
  for (const handle of handles) {
    if (handle?.group && viewer?.scene?.scene) {
      viewer.scene.scene.remove(handle.group)
    }
    for (const record of handle?.records ?? []) {
      record.line?.geometry?.dispose?.()
    }
    handle?.material?.dispose?.()
  }
}

const distanceToSegment = (px, py, ax, ay, bx, by) => {
  const abx = bx - ax
  const aby = by - ay
  const lengthSquared = abx * abx + aby * aby
  if (!lengthSquared) return Math.hypot(px - ax, py - ay)

  const t = Math.max(
    0,
    Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lengthSquared),
  )
  return Math.hypot(px - (ax + t * abx), py - (ay + t * aby))
}

/**
 * Return the closest rebar line under a screen-space click.
 */
export const hitTestRebarLines = (
  handles,
  viewer,
  clientX,
  clientY,
  rect,
  threshold = HIT_THRESHOLD_PX,
) => {
  const camera = viewer?.scene?.getActiveCamera?.() ?? viewer?.scene?.camera
  if (!camera || !rect) return null

  camera.updateMatrixWorld(true)
  const targetX = clientX - rect.left
  const targetY = clientY - rect.top
  const projected = new THREE.Vector3()
  let closest = null
  let closestDistance = threshold

  for (const handle of handles ?? []) {
    for (const record of handle.records ?? []) {
      for (let i = 1; i < record.points.length; i += 1) {
        projected.copy(record.points[i - 1]).project(camera)
        const ax = (projected.x + 1) * 0.5 * rect.width
        const ay = (1 - projected.y) * 0.5 * rect.height
        const aBehind = projected.z < -1 || projected.z > 1

        projected.copy(record.points[i]).project(camera)
        const bx = (projected.x + 1) * 0.5 * rect.width
        const by = (1 - projected.y) * 0.5 * rect.height
        const bBehind = projected.z < -1 || projected.z > 1

        if (aBehind && bBehind) continue
        const distance = distanceToSegment(targetX, targetY, ax, ay, bx, by)
        if (distance < closestDistance) {
          closestDistance = distance
          closest = record
        }
      }
    }
  }

  return closest
}
