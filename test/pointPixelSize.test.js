import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyPointPixelSize,
  clampPointPixelSize,
} from '../src/utils/pointPixelSize.js'

test('clampPointPixelSize keeps integers inside 1 to 10', () => {
  assert.equal(clampPointPixelSize(1), 1)
  assert.equal(clampPointPixelSize(10), 10)
  assert.equal(clampPointPixelSize(3.6), 4)
  assert.equal(clampPointPixelSize(0), 1)
  assert.equal(clampPointPixelSize(99), 10)
  assert.equal(clampPointPixelSize(Number.NaN), 1)
})

test('applyPointPixelSize writes fixed screen pixels onto the material', () => {
  globalThis.Potree = { PointSizeType: { FIXED: 7 } }
  const material = { size: 0, minSize: 2, pointSizeType: 2 }
  applyPointPixelSize(material, 3)
  assert.equal(material.size, 3)
  assert.equal(material.minSize, 3)
  assert.equal(material.pointSizeType, 7)
  applyPointPixelSize(null, 4)
})
