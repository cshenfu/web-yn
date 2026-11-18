import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getSplitCompareUrls,
  selectCloudUrls,
} from '../src/pages/potree/processData.js'

const files = [
  'https://example.com/top',
  'https://example.com/bottom',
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
