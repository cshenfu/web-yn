import assert from 'node:assert/strict'
import test from 'node:test'
import { anchorPolyline } from './potreeRebarUtils.js'

test('ring vertices stay meter-scale after leaving EPSG:4543 origin', () => {
  const points = []
  for (let i = 0; i < 16; i += 1) {
    const angle = (i / 16) * Math.PI * 2
    points.push({
      x: 658000 + 12 * Math.cos(angle),
      y: 2611000 + 12 * Math.sin(angle),
      z: 1850 + 0.02 * i,
    })
  }
  const { origin, local } = anchorPolyline(points)
  assert.equal(origin, points[0])
  assert.equal(local[0].x, 0)
  assert.equal(local[0].y, 0)
  assert.equal(local[0].z, 0)
  const span = Math.max(...local.flatMap((point) => [
    Math.abs(point.x),
    Math.abs(point.y),
    Math.abs(point.z),
  ]))
  assert.ok(span < 25)
  assert.ok(Math.abs(local[4].x - (points[4].x - points[0].x)) < 1e-9)
})
