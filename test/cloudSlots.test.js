import assert from 'node:assert/strict'
import test from 'node:test'
import {
  filterRebarGeometry,
  getSplitCompareUrls,
  rebarLayersForView,
  selectCloudUrls,
} from './processData.js'

const files = [
  'https://example.com/top',
  'https://example.com/bottom',
]

const geometry = [
  { properties: { layer: 'top' }, coordinates: [[0, 0, 0]] },
  { properties: { layer: 'bottom' }, coordinates: [[1, 1, 1]] },
  { properties: { layer: 'other' }, coordinates: [[2, 2, 2]] },
]

test('施工前 loads output_files[0] and 施工后 loads output_files[1]', () => {
  assert.deepEqual(
    selectCloudUrls(files, { before: true }),
    ['https://example.com/top/metadata.json'],
  )
  assert.deepEqual(
    selectCloudUrls(files, { after: true }),
    ['https://example.com/bottom/metadata.json'],
  )
  assert.deepEqual(getSplitCompareUrls(files), {
    before: 'https://example.com/top/metadata.json',
    after: 'https://example.com/bottom/metadata.json',
  })
})

test('rebar lines: 施工前 is bottom, 施工后 is top', () => {
  assert.deepEqual(rebarLayersForView({ before: true }), {
    main: ['bottom'],
    beforePane: [],
  })
  assert.deepEqual(rebarLayersForView({ after: true }), {
    main: ['top'],
    beforePane: [],
  })
  assert.deepEqual(rebarLayersForView({ split: true, before: true }), {
    main: ['top'],
    beforePane: ['bottom'],
  })
  const bottom = filterRebarGeometry(geometry, ['bottom'])
  const top = filterRebarGeometry(geometry, ['top'])
  assert.deepEqual(bottom.map((item) => item.properties.layer), ['bottom'])
  assert.deepEqual(top.map((item) => item.properties.layer), ['top'])
})
