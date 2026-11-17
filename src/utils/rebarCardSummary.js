/**
 * 钢筋质量白卡行：直径下沉到指标列，扫描 / 设计只放根数。
 */

import { filterQualificationRows } from './potreeIndicatorCardConfig.js'

const PASS_STATUS = new Set(['合格', '通过', '符合'])
const FAIL_STATUS = new Set(['不合格', '不通过', '不符合'])

/**
 * 根数展示，空值显示为 -。
 *
 * @param {*} value - 根数
 * @returns {string} 带「根」的文本，空值为 -
 */
function formatRebarCount(value) {
  if (value == null || value === '') return '-'
  const count = Number(value)
  return Number.isFinite(count) ? `${count}根` : String(value)
}

/**
 * 偏差展示，空值显示为 -。
 *
 * @param {*} value - 偏差数值
 * @param {string} unit - 单位，如 mm、根
 * @returns {string} 带单位文本，空值为 -
 */
function formatRebarDeviation(value, unit) {
  if (value == null || value === '') return '-'
  const amount = Number(value)
  return Number.isFinite(amount) ? `${amount}${unit}` : String(value)
}

/**
 * 非零偏差标红，0 和空值不标。
 *
 * @param {*} value - 偏差数值
 * @returns {'fail'|undefined} 非零为 fail
 */
function rebarDeviationTone(value) {
  const amount = Number(value)
  if (!Number.isFinite(amount) || amount === 0) return undefined
  return 'fail'
}

/**
 * 按直径从大到小对齐扫描与设计规格。
 *
 * @param {Array<{diameterMm: number, count: number}>} [scanSpecs] - 扫描规格
 * @param {Array<{diameterMm: number, count: number}>} [designSpecs] - 设计规格
 * @returns {Array<{diameterMm: number, scan: object|null, design: object|null}>} 对齐后的规格
 */
function alignRebarSpecs(scanSpecs = [], designSpecs = []) {
  const scanByDiameter = new Map(
    scanSpecs.map((item) => [Number(item.diameterMm), item]),
  )
  const designByDiameter = new Map(
    designSpecs.map((item) => [Number(item.diameterMm), item]),
  )
  return [...new Set([...scanByDiameter.keys(), ...designByDiameter.keys()])]
    .filter(Number.isFinite)
    .sort((a, b) => b - a)
    .map((diameterMm) => ({
      diameterMm,
      scan: scanByDiameter.get(diameterMm) ?? null,
      design: designByDiameter.get(diameterMm) ?? null,
    }))
}

/**
 * 规格行标红。直径对不上标指标和扫描；根数不足只标扫描。
 *
 * @param {object|null} scan - 扫描规格
 * @param {object|null} design - 设计规格
 * @returns {{labelTone: 'fail'|undefined, scanTone: 'fail'|undefined, designTone: undefined}} 单元格色调
 */
function rebarSpecTones(scan, design) {
  const scanOnly = !!scan && !design
  const designOnly = !!design && !scan
  const short = !!design && (!scan || Number(scan.count) < Number(design.count))
  const mismatch = scanOnly || designOnly
  return {
    labelTone: mismatch ? 'fail' : undefined,
    scanTone: mismatch || short ? 'fail' : undefined,
    designTone: undefined,
  }
}

/**
 * 一条规格对应的指标行。
 *
 * @param {string} groupKey - 分组键，保证跨组 key 不重复
 * @param {{diameterMm: number, scan: object|null, design: object|null}} item - 对齐后的规格
 * @returns {object} 白卡行
 */
function buildRebarSpecRow(groupKey, item) {
  return {
    key: `${groupKey}-${item.diameterMm}`,
    label: `Φ${item.diameterMm}mm`,
    scan: formatRebarCount(item.scan?.count),
    design: formatRebarCount(item.design?.count),
    ...rebarSpecTones(item.scan, item.design),
  }
}

/**
 * 一组钢筋：先分组行，再按直径各一行。没有规格时补一行占位。
 *
 * @param {object} group - subIndicators 的一项
 * @param {number} groupIndex - 分组序号，用于缺省 key
 * @returns {object[]} 分组行加规格行
 */
function buildRebarGroupRows(group, groupIndex) {
  const groupKey = group?.indicatorKey ?? `group-${groupIndex}`
  const aligned = alignRebarSpecs(group?.scanSpecs, group?.designSpecs)
  const specRows = aligned.length
    ? aligned.map((item) => buildRebarSpecRow(groupKey, item))
    : [{
      key: `${groupKey}-empty`,
      label: '-',
      scan: '-',
      design: '-',
    }]
  return [
    { type: 'group', key: groupKey, label: group?.indicatorName ?? '-' },
    ...specRows,
  ]
}

/**
 * 规格行里是否有标红单元格。
 *
 * @param {object[]} rows - 含分组行的规格行
 * @returns {boolean} 有标红时为 true
 */
function specRowsFailed(rows) {
  return rows.some((row) => row.labelTone === 'fail' || row.scanTone === 'fail')
}

/**
 * 钢筋卡是否通过。有明确状态时以状态为准，否则看偏差和规格是否标红。
 *
 * @param {object|null|undefined} stats - 钢筋对比指标
 * @param {object[]} specRows - 规格行
 * @returns {boolean} 通过时为 true
 */
function isRebarPassed(stats, specRows) {
  const status = stats?.surveypointStatus
  if (PASS_STATUS.has(status)) return true
  if (FAIL_STATUS.has(status)) return false
  if (rebarDeviationTone(stats?.diameterDeviationMm) === 'fail') return false
  if (rebarDeviationTone(stats?.countDeviation) === 'fail') return false
  return !specRowsFailed(specRows)
}

/**
 * 直径偏差、根数偏差两行，非零标红并合并扫描 / 设计列。
 *
 * @param {object|null|undefined} stats - 钢筋对比指标
 * @returns {object[]} 两行偏差
 */
function buildRebarDeviationRows(stats) {
  return [
    {
      key: 'diameter-dev',
      label: '直径偏差',
      scan: formatRebarDeviation(stats?.diameterDeviationMm, 'mm'),
      merged: true,
      tone: rebarDeviationTone(stats?.diameterDeviationMm),
    },
    {
      key: 'count-dev',
      label: '根数偏差',
      scan: formatRebarDeviation(stats?.countDeviation, '根'),
      merged: true,
      tone: rebarDeviationTone(stats?.countDeviation),
    },
  ]
}

/**
 * 组装钢筋质量白卡。合格值、校验结果交给统一开关，默认不显示。
 *
 * @param {object|null|undefined} stats - rebar.comparisonIndicators
 * @param {string} sampleName - 机位号
 * @returns {object} 白卡模型，scroll 为 true 时表格内部滚动
 */
export function buildRebarSummary(stats, sampleName) {
  const specRows = (stats?.subIndicators ?? [])
    .flatMap((group, index) => buildRebarGroupRows(group, index))
  const passed = isRebarPassed(stats, specRows)
  return {
    title: '钢筋质量',
    sample: sampleName || '-',
    failed: !passed,
    scroll: true,
    rows: filterQualificationRows([
      ...specRows,
      ...buildRebarDeviationRows(stats),
      {
        key: 'qualify',
        label: '合格值',
        scan: stats?.qualificationBasis || '=设计值',
        merged: true,
      },
      {
        key: 'result',
        label: '校验结果',
        scan: passed ? '通过' : '不通过',
        merged: true,
        tone: passed ? 'pass' : 'fail',
      },
    ]),
  }
}
