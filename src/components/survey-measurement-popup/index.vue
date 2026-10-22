<template>
  <div
    v-if="visible"
    class="smp"
    :class="{ 'smp--center': placement === 'center' }"
    :style="anchorStyle"
  >
    <div class="smp__header">
      <span class="smp__title-wrap">
        <span class="smp__caret" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="16" height="16">
            <defs>
              <linearGradient id="smpCaretGrad" x1="0%" y1="50%" x2="100%" y2="50%">
                <stop offset="0%" stop-color="#0956F8" stop-opacity="0.35" />
                <stop offset="55%" stop-color="#2B7BFF" />
                <stop offset="100%" stop-color="#5BA0FF" />
              </linearGradient>
            </defs>
            <path d="M4 2L14 8L4 14V2Z" fill="url(#smpCaretGrad)" />
          </svg>
        </span>
        <span class="smp__title">{{ cardTitle }}</span>
      </span>
      <button class="smp__close" type="button" aria-label="关闭" @click="$emit('close')">
        <svg viewBox="0 0 16 16" width="16" height="16">
          <path
            d="M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6"
            fill="none"
            stroke="currentColor"
            stroke-width="1.4"
            stroke-linecap="round"
          />
        </svg>
      </button>
    </div>

    <div v-if="isSurveyPoint && stats" class="smp__stats">
      <div class="smp__stat">
        <span class="smp__stat-label">总采样数：</span>
        <span class="smp__stat-num">{{ stats.totalSamples }}</span>
      </div>
      <div class="smp__stat">
        <span class="smp__stat-label">合格数：</span>
        <span class="smp__stat-num">{{ stats.qualifiedSamples }}</span>
      </div>
      <div class="smp__stat">
        <span class="smp__stat-label">不合格数：</span>
        <span class="smp__stat-num">{{ stats.unqualifiedSamples }}</span>
      </div>
      <div class="smp__stat">
        <span class="smp__stat-label">合格率：</span>
        <span class="smp__stat-num">{{ stats.qualificationRate }}%</span>
      </div>
      <div class="smp__stat">
        <span class="smp__stat-label">最小值：</span>
        <span class="smp__stat-num">{{ stats.minValue }}{{ stats.unit }}</span>
      </div>
      <div class="smp__stat">
        <span class="smp__stat-label">最大值：</span>
        <span class="smp__stat-num">{{ stats.maxValue }}{{ stats.unit }}</span>
      </div>
      <div class="smp__stat">
        <span class="smp__stat-label">均值：</span>
        <span class="smp__stat-num">{{ stats.meanValue }}{{ stats.unit }}</span>
      </div>
    </div>

    <div v-if="isSurveyPoint && p" class="smp__table-wrap">
      <table class="smp__table">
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
            <td
              class="smp__td smp__td--point"
              :class="{ 'smp__td--alert': cardFailed }"
              rowspan="4"
            >#{{ p.surveypointName }}</td>
            <td class="smp__td smp__td--label">{{ meta.scanLabel }}</td>
            <td
              class="smp__td"
              :class="{ 'smp__td--alert': cardFailed }"
            >{{ scanValue }}{{ meta.unit }}</td>
            <td class="smp__td">{{ p.designValue }}{{ meta.unit }}</td>
          </tr>
          <tr>
            <td class="smp__td smp__td--label">偏差</td>
            <td
              class="smp__td"
              colspan="2"
              :class="{ 'smp__td--alert': cardFailed }"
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
              :class="cardFailed ? 'smp--fail' : 'smp--pass'"
            >
              <span class="smp__result">
                <span class="smp__result-icon" aria-hidden="true">
                  <svg v-if="cardFailed" viewBox="0 0 14 14" width="14" height="14">
                    <circle cx="7" cy="7" r="6" fill="none" stroke="currentColor" stroke-width="1.2" />
                    <path
                      d="M4.6 4.6l4.8 4.8M9.4 4.6l-4.8 4.8"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.2"
                      stroke-linecap="round"
                    />
                  </svg>
                  <svg v-else viewBox="0 0 14 14" width="14" height="14">
                    <circle cx="7" cy="7" r="6" fill="none" stroke="currentColor" stroke-width="1.2" />
                    <path
                      d="M4.2 7.1l1.9 1.9 3.7-3.8"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </svg>
                </span>
                <span>{{ p.surveypointStatus }}</span>
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-else-if="summaryModel" class="smp__table-wrap">
      <table class="smp__table">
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
              :class="{ 'smp__td--alert': cardFailed }"
              :rowspan="summaryModel.rows.length"
            >{{ summaryModel.sample }}</td>
            <td class="smp__td smp__td--label">{{ row.label }}</td>
            <td
              class="smp__td"
              :class="summaryCellClass(row)"
              :colspan="row.merged ? 2 : 1"
            >
              <span v-if="row.label === '校验结果'" class="smp__result">
                <span class="smp__result-icon" aria-hidden="true">
                  <svg v-if="cardFailed" viewBox="0 0 14 14" width="14" height="14">
                    <circle cx="7" cy="7" r="6" fill="none" stroke="currentColor" stroke-width="1.2" />
                    <path
                      d="M4.6 4.6l4.8 4.8M9.4 4.6l-4.8 4.8"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.2"
                      stroke-linecap="round"
                    />
                  </svg>
                  <svg v-else viewBox="0 0 14 14" width="14" height="14">
                    <circle cx="7" cy="7" r="6" fill="none" stroke="currentColor" stroke-width="1.2" />
                    <path
                      d="M4.2 7.1l1.9 1.9 3.7-3.8"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                  </svg>
                </span>
                <span>{{ row.scan }}</span>
              </span>
              <template v-else>{{ row.scan }}</template>
            </td>
            <td v-if="!row.merged" class="smp__td">{{ row.design }}</td>
          </tr>
        </tbody>
      </table>
    </div>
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

const cardFailed = computed(() => {
  if (isSurveyPoint.value) return !isPass.value
  const last = summaryModel.value?.rows?.at(-1)
  return last?.tone === 'fail'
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
      {
        label: '偏差',
        scan: `${sign}${formatNumber(deviation)}`,
        merged: true,
        tone: passed ? undefined : 'fail',
      },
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
      {
        label: '偏差',
        scan: formatNumber(stats?.deviationValue),
        merged: true,
        tone: passed ? undefined : 'fail',
      },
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
      {
        label: '偏差',
        scan: formatNumber(stats?.deviationValue),
        merged: true,
        tone: passed ? undefined : 'fail',
      },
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
      {
        label: '偏差',
        scan: formatNumber(stats?.deviationValue),
        merged: true,
        tone: passed ? undefined : 'fail',
      },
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
 * 通过 / 不通过 / 偏差单元格 class。
 *
 * @param {{ tone?: string, label?: string }} row - 行模型
 * @returns {string} class 名
 */
function summaryCellClass(row) {
  if (row.tone === 'pass') return 'smp--pass'
  if (row.tone === 'fail') return 'smp--fail'
  if (row.label === '偏差' && cardFailed.value) return 'smp__td--alert'
  return ''
}
</script>

<style scoped>
.smp {
  --smp-title: #26292E;
  --smp-text: #081422;
  --smp-muted: #80868D;
  --smp-fail: #EB4444;
  --smp-pass: #2BA471;
  --smp-brand: #0052D9;
  --smp-line: rgba(8, 20, 34, 0.04);
  position: fixed;
  box-sizing: border-box;
  width: 394px;
  background: linear-gradient(180deg, #F2F9FF 0%, rgba(242, 249, 255, 0.8) 100%);
  border: 0;
  border-top: 1px solid rgba(255, 255, 255, 0.85);
  border-radius: 4px;
  color: var(--smp-text);
  font-family: 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif;
  font-size: 12px;
  z-index: 2000;
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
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
  height: 36px;
  padding: 5px 9px;
  box-sizing: border-box;
  background: linear-gradient(
    90deg,
    rgba(9, 86, 248, 0.15) 0%,
    rgba(9, 86, 248, 0.0001) 100%
  );
}
.smp__title-wrap {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.smp__caret {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  filter: drop-shadow(0 0 2px rgba(43, 123, 255, 0.55));
}
.smp__caret svg { display: block; }
.smp__title {
  font-size: 16px;
  line-height: 22px;
  font-weight: 500;
  color: var(--smp-title);
}
.smp__close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  background: none;
  border: none;
  color: var(--smp-muted);
  cursor: pointer;
  padding: 0;
}
.smp__close svg { display: block; }
.smp__close:hover { color: var(--smp-title); }
.smp__stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px 8px;
  padding: 0 16px 16px;
  box-sizing: border-box;
}
.smp__stat {
  display: flex;
  align-items: baseline;
  min-width: 0;
  font-size: 12px;
  line-height: 20px;
  white-space: nowrap;
}
.smp__stat-label { color: var(--smp-muted); }
.smp__stat-num { color: var(--smp-text); }
.smp--pass { color: var(--smp-pass) !important; }
.smp--fail { color: var(--smp-fail) !important; }
.smp__table-wrap {
  box-sizing: border-box;
  margin: 0 16px 16px;
}
.smp__table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  border: 1px solid var(--smp-line);
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.72);
}
.smp__th {
  background: transparent;
  color: var(--smp-muted);
  font-size: 12px;
  font-weight: 400;
  text-align: center;
  padding: 4px;
  border: 1px solid var(--smp-line);
}
.smp__th:nth-child(1) { width: 18%; }
.smp__th:nth-child(2) { width: 22%; }
.smp__th:nth-child(3) { width: 30%; }
.smp__th:nth-child(4) { width: 30%; }
.smp__td {
  text-align: center;
  padding: 4px 6px;
  border: 1px solid var(--smp-line);
  color: var(--smp-text);
  font-size: 12px;
  line-height: 20px;
  vertical-align: middle;
}
.smp__td--point {
  font-weight: 600;
  font-size: 12px;
  color: var(--smp-text);
  background: transparent;
}
.smp__td--label {
  color: var(--smp-text);
  text-align: left;
  padding-left: 12px;
}
.smp__td--qualify {
  color: var(--smp-text);
  font-size: 12px;
}
.smp__td--result { font-weight: 400; }
.smp__td--alert { color: var(--smp-fail); }
.smp__result {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
.smp__result-icon {
  display: flex;
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}
.smp__result-icon svg { display: block; }
</style>
