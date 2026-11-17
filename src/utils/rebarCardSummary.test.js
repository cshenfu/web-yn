import assert from 'node:assert/strict'
import test from 'node:test'
import { buildRebarSummary } from './rebarCardSummary.js'

const matchedStats = {
  surveypointStatus: '合格',
  diameterDeviationMm: 0,
  countDeviation: 0,
  qualificationBasis: '=设计值',
  subIndicators: [
    {
      indicatorName: '下层径向筋',
      scanSpecs: [{ diameterMm: 32, count: 96 }, { diameterMm: 36, count: 192 }],
      designSpecs: [{ diameterMm: 36, count: 192 }, { diameterMm: 32, count: 96 }],
    },
    {
      indicatorName: '下层环向筋',
      scanSpecs: [{ diameterMm: 28, count: 62 }],
      designSpecs: [{ diameterMm: 28, count: 62 }],
    },
  ],
}

test('matched rebar card keeps diameter on the label and counts in scan/design', () => {
  const card = buildRebarSummary(matchedStats, 'F04')
  assert.equal(card.title, '钢筋质量')
  assert.equal(card.sample, 'F04')
  assert.equal(card.failed, false)
  assert.equal(card.scroll, true)
  assert.deepEqual(card.rows.map((row) => row.label), [
    '下层径向筋',
    'Φ36mm',
    'Φ32mm',
    '下层环向筋',
    'Φ28mm',
    '直径偏差',
    '根数偏差',
  ])
  assert.equal(card.rows[0].type, 'group')
  assert.equal(card.rows[1].scan, '192根')
  assert.equal(card.rows[1].design, '192根')
  assert.equal(card.rows[1].scanTone, undefined)
  assert.equal(card.rows[5].scan, '0mm')
  assert.equal(card.rows[5].tone, undefined)
  assert.equal(card.rows[5].merged, true)
  assert.equal(card.rows.some((row) => row.label === '合格值'), false)
})

test('mismatch and short count follow the design-draft highlight', () => {
  const card = buildRebarSummary({
    surveypointStatus: '不合格',
    diameterDeviationMm: -3,
    countDeviation: -3,
    subIndicators: [
      {
        indicatorName: '下层环向筋',
        scanSpecs: [{ diameterMm: 25, count: 62 }],
        designSpecs: [{ diameterMm: 28, count: 62 }],
      },
      {
        indicatorName: '上层环向筋',
        scanSpecs: [{ diameterMm: 28, count: 50 }],
        designSpecs: [{ diameterMm: 28, count: 53 }],
      },
    ],
  }, 'F04')
  const scanOnly = card.rows.find((row) => row.label === 'Φ25mm')
  const designOnly = card.rows.find((row) => row.label === 'Φ28mm' && row.scan === '-')
  const short = card.rows.find((row) => row.scan === '50根')
  assert.equal(card.failed, true)
  assert.equal(scanOnly.labelTone, 'fail')
  assert.equal(scanOnly.scanTone, 'fail')
  assert.equal(scanOnly.design, '-')
  assert.equal(scanOnly.designTone, undefined)
  assert.equal(designOnly.labelTone, 'fail')
  assert.equal(designOnly.scanTone, 'fail')
  assert.equal(designOnly.design, '62根')
  assert.equal(short.labelTone, undefined)
  assert.equal(short.scanTone, 'fail')
  assert.equal(short.design, '53根')
  assert.equal(short.designTone, undefined)
  const diameterDev = card.rows.find((row) => row.label === '直径偏差')
  const countDev = card.rows.find((row) => row.label === '根数偏差')
  assert.equal(diameterDev.scan, '-3mm')
  assert.equal(diameterDev.tone, 'fail')
  assert.equal(countDev.scan, '-3根')
  assert.equal(countDev.tone, 'fail')
})

test('explicit pass status stays green when numbers have no defect', () => {
  const card = buildRebarSummary({
    surveypointStatus: '符合',
    diameterDeviationMm: 0,
    countDeviation: 0,
    subIndicators: [],
  }, '')
  assert.equal(card.sample, '-')
  assert.equal(card.failed, false)
  assert.equal(card.rows.length, 2)
})
