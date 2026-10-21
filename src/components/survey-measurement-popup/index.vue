<template>
  <div
    v-if="visible"
    class="smp"
    :class="{ 'smp--center': placement === 'center' }"
    :style="anchorStyle"
  >
    <div class="smp__header">
      <span class="smp__title">{{ cardTitle }}</span>
      <button class="smp__close" @click="$emit('close')">×</button>
    </div>

    <div v-if="isSurveyPoint && stats" class="smp__stats">
      <div class="smp__stat-line smp__stat-line--total">
        <span class="smp__stat-label">总采样数：</span>
        <span class="smp__stat-num">{{ stats.totalSamples }}</span>
      </div>
      <div class="smp__stat-line">
        <span class="smp__stat-label">合格数：</span>
        <span class="smp__stat-num smp--pass">{{ stats.qualifiedSamples }}</span>
        <span class="smp__stat-sep"></span>
        <span class="smp__stat-label">不合格数：</span>
        <span class="smp__stat-num smp--fail">{{ stats.unqualifiedSamples }}</span>
        <span class="smp__stat-sep"></span>
        <span class="smp__stat-label">合格率：</span>
        <span
          class="smp__stat-num"
          :style="{ color: stats.qualificationRate >= 100 ? '#27AE60' : '#E74C3C' }"
        >{{ stats.qualificationRate }}%</span>
      </div>
      <div class="smp__stat-line">
        <span class="smp__stat-label">最小值：</span>
        <span class="smp__stat-num">{{ stats.minValue }}{{ stats.unit }}</span>
        <span class="smp__stat-sep"></span>
        <span class="smp__stat-label">最大值：</span>
        <span class="smp__stat-num">{{ stats.maxValue }}{{ stats.unit }}</span>
        <span class="smp__stat-sep"></span>
        <span class="smp__stat-label">均值：</span>
        <span class="smp__stat-num">{{ stats.meanValue }}{{ stats.unit }}</span>
      </div>
    </div>

    <table v-if="isSurveyPoint && p" class="smp__table">
      <thead>
        <tr>
          <th class="smp__th">采样</th>
          <th class="smp__th">指标</th>
          <th class="smp__th">扫描</th>
          <th class="smp__th">设计</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="smp__td smp__td--point" rowspan="4">#{{ p.surveypointName }}</td>
          <td class="smp__td smp__td--label">{{ meta.scanLabel }}</td>
          <td class="smp__td">{{ scanValue }}{{ meta.unit }}</td>
          <td class="smp__td">{{ p.designValue }}{{ meta.unit }}</td>
        </tr>
        <tr>
          <td class="smp__td smp__td--label">偏差</td>
          <td
            class="smp__td"
            colspan="2"
            :style="{ color: Number(p.deviationValue) < 0 ? '#E74C3C' : '#27AE60' }"
          >{{ p.deviationValue }}{{ meta.deviationUnit }}</td>
        </tr>
        <tr>
          <td class="smp__td smp__td--label">合格值</td>
          <td class="smp__td smp__td--qualify" colspan="2">{{ qualifiedRange }}</td>
        </tr>
        <tr>
          <td class="smp__td smp__td--label">校验结果</td>
          <td
            class="smp__td smp__td--result"
            colspan="2"
            :style="{ color: isPass ? '#27AE60' : '#E74C3C' }"
          >{{ p.surveypointStatus }}</td>
        </tr>
      </tbody>
    </table>

    <table v-else-if="summaryModel" class="smp__table">
      <thead>
        <tr>
          <th class="smp__th">采样</th>
          <th class="smp__th">指标</th>
          <th class="smp__th">扫描</th>
          <th class="smp__th">设计</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, idx) in summaryModel.rows" :key="row.label">
          <td
            v-if="idx === 0"
            class="smp__td smp__td--point"
            :rowspan="summaryModel.rows.length"
          >{{ summaryModel.sample }}</td>
          <td class="smp__td smp__td--label">{{ row.label }}</td>
          <td
            class="smp__td"
            :class="toneClass(row.tone)"
            :colspan="row.merged ? 2 : 1"
          >{{ row.scan }}</td>
          <td v-if="!row.merged" class="smp__td">{{ row.design }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const SURVEY_INDICATORS = new Set([
  'road_width',
  'road_thickness',
  'longitudinal_elevation',
])

const props = defineProps({
  visible: { type: Boolean, default: false },
  x: { type: Number, default: 0 },
  y: { type: Number, default: 0 },
  indicator: { type: String, default: '' },
  stats: { type: Object, default: null },
  feature: { type: Object, default: null },
  placement: { type: String, default: 'anchor' },
  sampleName: { type: String, default: '' },
})

defineEmits(['close'])

const META_MAP = {
  road_width: {
    title: '宽度',
    scanLabel: '宽度',
    scanField: 'surveypointWidth',
    unit: 'mm',
    deviationUnit: 'mm',
  },
  road_thickness: {
    title: '厚度',
    scanLabel: '厚度',
    scanField: 'surveypointThickness',
    unit: 'mm',
    deviationUnit: 'mm',
  },
  longitudinal_elevation: {
    title: '纵断高程',
    scanLabel: '高程',
    scanField: 'surveypointElevation',
    unit: 'm',
    deviationUnit: 'mm',
  },
}

const isSurveyPoint = computed(() => SURVEY_INDICATORS.has(props.indicator))

const meta = computed(() => META_MAP[props.indicator] ?? {
  title: props.indicator,
  scanLabel: '扫描值',
  scanField: '',
  unit: '',
  deviationUnit: '',
})

const p = computed(() => props.feature?.properties ?? props.feature ?? null)

const scanValue = computed(() => {
  if (!p.value || !meta.value.scanField) return '-'
  return p.value[meta.value.scanField] ?? '-'
})

const isPass = computed(() => {
  const status = p.value?.surveypointStatus
  return status === '合格' || status === '通过'
})

const qualifiedRange = computed(() => {
  if (!p.value) return '-'
  const lo = p.value.lowerToleranceValue
  const hi = p.value.upperToleranceValue
  if (lo != null && hi != null) return `${lo} ~ ${hi}mm`
  return '大于等于设计值'
})

const summaryModel = computed(() => {
  if (isSurveyPoint.value) return null
  if (props.indicator === 'earthwork') {
    return buildEarthworkSummary(props.stats, props.sampleName)
  }
  if (props.indicator === 'center_offset' || props.indicator === 'retaining_wall') {
    const title = props.indicator === 'retaining_wall' ? '挡墙' : '长度'
    return buildLengthSummary(props.stats, props.sampleName, title)
  }
  if (props.indicator === 'path_offset') {
    return buildPathOffsetSummary(props.stats, props.sampleName)
  }
  if (props.indicator === 'building_area') {
    return buildAreaSummary(props.stats, props.sampleName)
  }
  return null
})

const cardTitle = computed(() => {
  if (isSurveyPoint.value) return meta.value.title
  return summaryModel.value?.title || props.indicator
})

const anchorStyle = computed(() => {
  if (props.placement === 'center') return {}
  return { left: `${props.x}px`, top: `${props.y}px` }
})

/**
 * 把数值格式化成定点小数，非法值显示为 -。
 *
 * @param {*} val - 原始值
 * @param {number} digits - 小数位
 * @returns {string} 展示文本
 */
function formatNumber(val, digits = 2) {
  if (val == null || val === '') return '-'
  const n = Number(val)
  return Number.isFinite(n) ? n.toFixed(digits) : String(val)
}

/**
 * 转成数字，非法时按 0。
 *
 * @param {*} val - 原始值
 * @returns {number} 数字
 */
function toNumber(val) {
  const n = Number(val)
  return Number.isFinite(n) ? n : 0
}

/**
 * 校验结果是否通过。
 *
 * @param {object|null} stats - 对比指标
 * @returns {boolean} 通过时为 true
 */
function isStatusPass(stats) {
  const status = stats?.surveypointStatus
  return status === '合格' || status === '通过'
}

/**
 * 组装土石方白卡行。
 *
 * @param {object|null} stats - 对比指标
 * @param {string} sampleName - 采样列文案
 * @returns {object} 白卡模型
 */
function buildEarthworkSummary(stats, sampleName) {
  const scanCut = toNumber(stats?.excavationScanValue)
  const designCut = toNumber(stats?.excavationDesignValue)
  const scanFill = toNumber(stats?.backfillScanValue)
  const designFill = toNumber(stats?.backfillDesignValue)
  const deviation = (scanCut + scanFill) - (designCut + designFill)
  const designTotal = designCut + designFill
  const rate = designTotal === 0 ? 0 : deviation / designTotal
  const passed = Math.abs(rate) <= 0.02
  const sign = deviation >= 0 ? '+' : ''
  return {
    title: '土石方',
    sample: sampleName || '-',
    rows: [
      { label: '土方开挖', scan: formatNumber(scanCut), design: formatNumber(designCut) },
      { label: '土方回填', scan: formatNumber(scanFill), design: formatNumber(designFill) },
      { label: '偏差', scan: `${sign}${formatNumber(deviation)}`, merged: true },
      { label: '合格值', scan: '±2%', merged: true },
      {
        label: '校验结果',
        scan: passed ? '通过' : '不通过',
        merged: true,
        tone: passed ? 'pass' : 'fail',
      },
    ],
  }
}

/**
 * 组装长度 / 挡墙白卡行。
 *
 * @param {object|null} stats - 对比指标或要素属性
 * @param {string} sampleName - 采样列文案
 * @param {string} title - 卡片标题
 * @returns {object} 白卡模型
 */
function buildLengthSummary(stats, sampleName, title) {
  const passed = isStatusPass(stats)
  return {
    title,
    sample: sampleName || '-',
    rows: [
      {
        label: '长度',
        scan: formatNumber(stats?.surveypointLength),
        design: formatNumber(stats?.designValue),
      },
      { label: '偏差', scan: formatNumber(stats?.deviationValue), merged: true },
      {
        label: '校验结果',
        scan: stats?.surveypointStatus ?? '-',
        merged: true,
        tone: passed ? 'pass' : 'fail',
      },
    ],
  }
}

/**
 * 组装路径偏移白卡行。
 *
 * @param {object|null} stats - 对比指标
 * @param {string} sampleName - 采样列文案
 * @returns {object} 白卡模型
 */
function buildPathOffsetSummary(stats, sampleName) {
  const passed = isStatusPass(stats)
  const offsetCount = stats?.offsetCount ?? stats?.offsetNumber ?? stats?.offsetNum
  return {
    title: '路径偏移',
    sample: sampleName || '-',
    rows: [
      {
        label: '面积',
        scan: formatNumber(stats?.constructionArea ?? stats?.surveypointArea),
        design: formatNumber(stats?.designArea ?? stats?.designValue),
      },
      { label: '偏差', scan: formatNumber(stats?.deviationValue), merged: true },
      { label: '偏移处数', scan: offsetCount ?? '-', merged: true },
      { label: '偏移总面积', scan: formatNumber(stats?.offsetArea), merged: true },
      {
        label: '校验结果',
        scan: stats?.surveypointStatus ?? '-',
        merged: true,
        tone: passed ? 'pass' : 'fail',
      },
    ],
  }
}

/**
 * 组装建筑面积白卡行。
 *
 * @param {object|null} stats - 对比指标
 * @param {string} sampleName - 采样列文案
 * @returns {object} 白卡模型
 */
function buildAreaSummary(stats, sampleName) {
  const passed = isStatusPass(stats)
  return {
    title: '建筑面积',
    sample: sampleName || '-',
    rows: [
      {
        label: '建筑面积',
        scan: formatNumber(stats?.surveypointArea),
        design: formatNumber(stats?.designValue),
      },
      { label: '偏差', scan: formatNumber(stats?.deviationValue), merged: true },
      {
        label: '校验结果',
        scan: stats?.surveypointStatus ?? '-',
        merged: true,
        tone: passed ? 'pass' : 'fail',
      },
    ],
  }
}

/**
 * 通过 / 不通过单元格 class。
 *
 * @param {string|undefined} tone - pass | fail
 * @returns {string} class 名
 */
function toneClass(tone) {
  if (tone === 'pass') return 'smp--pass'
  if (tone === 'fail') return 'smp--fail'
  return ''
}
</script>

<style scoped>
.smp {
  position: fixed;
  width: 400px;
  background: #fff;
  border: 1px solid #D1D5DB;
  border-radius: 4px;
  color: #1F2937;
  font-size: 13px;
  z-index: 2000;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15);
  overflow: hidden;
  pointer-events: auto;
  transform: translate(-50%, calc(-100% - 10px));
}
.smp--center {
  left: 50%;
  top: 42%;
  transform: translate(-50%, -50%);
}
.smp__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: #F3F4F6;
  border-bottom: 1px solid #E5E7EB;
}
.smp__title {
  font-size: 13px;
  font-weight: 700;
  color: #111827;
}
.smp__close {
  background: none;
  border: none;
  color: #6B7280;
  font-size: 18px;
  cursor: pointer;
  line-height: 1;
  padding: 0 2px;
}
.smp__close:hover { color: #111827; }
.smp__stats {
  padding: 8px 12px 6px;
  border-bottom: 1px solid #E5E7EB;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.smp__stat-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 2px;
  font-size: 12px;
}
.smp__stat-line--total { font-size: 13px; }
.smp__stat-label { color: #6B7280; }
.smp__stat-num { color: #111827; font-weight: 500; }
.smp__stat-sep { width: 12px; }
.smp--pass { color: #27AE60 !important; }
.smp--fail { color: #E74C3C !important; }
.smp__table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}
.smp__th {
  background: #F9FAFB;
  color: #6B7280;
  font-size: 12px;
  font-weight: 500;
  text-align: center;
  padding: 5px 4px;
  border: 1px solid #E5E7EB;
}
.smp__th:nth-child(1) { width: 52px; }
.smp__th:nth-child(2) { width: 68px; }
.smp__th:nth-child(3) { width: 100px; }
.smp__th:nth-child(4) { width: 100px; }
.smp__td {
  text-align: center;
  padding: 5px 6px;
  border: 1px solid #E5E7EB;
  color: #1F2937;
  font-size: 12px;
  vertical-align: middle;
}
.smp__td--point {
  font-weight: 600;
  font-size: 13px;
  color: #1F2937;
  background: #F9FAFB;
}
.smp__td--label {
  color: #374151;
  text-align: left;
  padding-left: 8px;
}
.smp__td--qualify {
  color: #374151;
  font-size: 11px;
}
.smp__td--result { font-weight: 600; }
</style>
