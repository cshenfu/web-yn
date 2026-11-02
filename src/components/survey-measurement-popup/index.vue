<template>
  <div
    v-if="visible"
    class="smp"
    :class="{ 'smp--center': placement === 'center' }"
    :style="anchorStyle"
  >
    <IndicatorCardHeader :title="cardTitle" @close="$emit('close')" />

    <div v-if="isSurveyPoint && stats" class="smp__stats">
      <div class="smp__stat">
        <span class="smp__stat-label">总采样数：</span>
        <span class="smp__stat-num">{{ stats.totalSamples }}</span>
      </div>
      <div class="smp__stat">
        <span class="smp__stat-label">符合数：</span>
        <span class="smp__stat-num">{{ stats.qualifiedSamples }}</span>
      </div>
      <div class="smp__stat">
        <span class="smp__stat-label">偏差数：</span>
        <span class="smp__stat-num">{{ stats.unqualifiedSamples }}</span>
      </div>
      <div class="smp__stat">
        <span class="smp__stat-label">偏差率：</span>
        <span class="smp__stat-num">{{ stats.qualificationRate }}%</span>
      </div>
      <div class="smp__stat">
        <span class="smp__stat-label">最小值：</span>
        <span class="smp__stat-num">{{ stats.minValue }}{{ meta.summaryUnit }}</span>
      </div>
      <div class="smp__stat">
        <span class="smp__stat-label">最大值：</span>
        <span class="smp__stat-num">{{ stats.maxValue }}{{ meta.summaryUnit }}</span>
      </div>
      <div class="smp__stat">
        <span class="smp__stat-label">均值：</span>
        <span class="smp__stat-num">{{ stats.meanValue }}{{ meta.summaryUnit }}</span>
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
              :class="cardFailed ? 'smp__td--alert' : 'smp__td--ok'"
              :rowspan="surveyPointRowSpan"
            >#{{ p.surveypointName }}</td>
            <td class="smp__td smp__td--label">{{ meta.scanLabel }}</td>
            <td
              class="smp__td smp__td--scan"
              :class="{ 'smp__td--alert': cardFailed }"
            >{{ scanValue }}{{ meta.pointUnit }}</td>
            <td class="smp__td">{{ p.designValue }}{{ meta.pointUnit }}</td>
          </tr>
          <tr>
            <td class="smp__td smp__td--label">偏差</td>
            <td
              class="smp__td"
              colspan="2"
              :class="{ 'smp__td--alert': cardFailed }"
            >{{ p.deviationValue }}{{ meta.deviationUnit }}</td>
          </tr>
          <tr v-if="SHOW_QUALIFICATION_FIELDS">
            <td class="smp__td smp__td--label">合格值</td>
            <td class="smp__td smp__td--qualify" colspan="2">{{ qualifiedRange }}</td>
          </tr>
          <tr v-if="SHOW_QUALIFICATION_FIELDS">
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
              :class="cardFailed ? 'smp__td--alert' : 'smp__td--ok'"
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
import IndicatorCardHeader from '@/components/indicator-card-header/index.vue'
import {
  SHOW_QUALIFICATION_FIELDS,
  filterQualificationRows,
} from '@/utils/potreeIndicatorCardConfig.js'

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
  pageType: { type: String, default: '' },
  processValue: { type: [String, Number], default: '' }, // 允许接收字符串或数字
})

defineEmits(['close'])

/**
 * 精准判断：当前是否命中“风机基础” + “基础回填” + “土石方”指标
 * 根据你的控制台打印，基础回填对应的 processValue 是数字 6
 */
const isFixedFoundationEarthwork = computed(() => {
  // 将传进来的值转为字符串比较，避免因为 6 是数字还是字符串导致判断失败
  const isBackfillProcess = String(props.processValue) === '6' 
  
  return props.pageType === 'foundation' 
      && isBackfillProcess 
      && props.indicator === 'earthwork'
})

const META_MAP = {
  road_width: {
    title: '宽度',
    scanLabel: '宽度',
    scanField: 'surveypointWidth',
    summaryUnit: 'm',
    pointUnit: 'm',
    deviationUnit: 'm',
  },
  road_thickness: {
    title: '厚度',
    scanLabel: '厚度',
    scanField: 'surveypointThickness',
    summaryUnit: 'mm',
    pointUnit: 'mm',
    deviationUnit: 'mm',
  },
  longitudinal_elevation: {
    title: '纵断高程',
    scanLabel: '高程',
    scanField: 'surveypointElevation',
    summaryUnit: 'm',
    pointUnit: 'mm',
    deviationUnit: 'mm',
  },
}

const isSurveyPoint = computed(() => SURVEY_INDICATORS.has(props.indicator))

const p = computed(() => props.feature?.properties ?? props.feature ?? null)

const meta = computed(() => {
  const base = META_MAP[props.indicator] ?? {
    title: props.indicator,
    scanLabel: '扫描值',
    scanField: '',
    summaryUnit: '',
    pointUnit: '',
    deviationUnit: '',
  }
  const pointDevUnit =
    p.value?.deviationValueUnit ?? p.value?.deviationUnit
  return {
    ...base,
    summaryUnit: props.stats?.unit || base.summaryUnit,
    pointUnit: base.pointUnit || props.stats?.unit,
    deviationUnit:
      pointDevUnit
      || props.stats?.deviationUnit
      || base.deviationUnit,
  }
})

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
  if (lo == null || hi == null) return '大于等于设计值'
  const toleranceUnit =
    p.value.ToleranceValueUnit
    ?? p.value.toleranceValueUnit
    ?? meta.value.deviationUnit
  return `${lo} ~ ${hi}${toleranceUnit}`
})

const summaryModel = computed(() => {
  if (isSurveyPoint.value) return null
  
  if (props.indicator === 'earthwork') {
    // 【核心修改】命中风机基础+基础回填，返回写死的数据
    if (isFixedFoundationEarthwork.value) {
      return {
        title: '土石方',
        sample: props.sampleName || '-',
        failed: true, // 强制为 true，让校验状态变红
        rows: filterQualificationRows([
          { label: '土方开挖', scan: '0m³', design: '-' },
          { label: '土方回填', scan: '517.65m³', design: '0.00m³' },
          { label: '偏差', scan: '+517.67m³', merged: true, tone: 'fail' },
          { label: '合格值', scan: '±2%', merged: true },
          { label: '校验结果', scan: '不通过', merged: true, tone: 'fail' },
        ]),
      }
    }
    
    // 其它情况的土石方，走原有动态计算
    return buildEarthworkSummary(props.stats, props.sampleName)
  }
  
  if (props.indicator === 'center_offset' || props.indicator === 'retaining_wall'
      || props.indicator === 'wall_length') {
    const title = props.indicator === 'retaining_wall' ? '挡墙' : '长度'
    return buildLengthSummary(props.stats, props.sampleName, title)
  }
  if (props.indicator === 'wall_material_qty') {
    return buildLengthSummary(props.stats, props.sampleName, '材料工程量', '工程量')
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

const surveyPointRowSpan = SHOW_QUALIFICATION_FIELDS ? 4 : 2

const cardFailed = computed(() => {
  if (isSurveyPoint.value) return !isPass.value
  return !!summaryModel.value?.failed
})

const anchorStyle = computed(() => {
  if (props.placement === 'center') return {}
  return { left: `${props.x}px`, top: `${props.y}px` }
})

function formatNumber(val, digits = 2) {
  if (val == null || val === '') return '-'
  const n = Number(val)
  return Number.isFinite(n) ? n.toFixed(digits) : String(val)
}

function formatWithUnit(val, unit, digits = 2) {
  if (val == null || val === '') return '-'
  const text = formatNumber(val, digits)
  if (text === '-' || !unit) return text
  return `${text}${unit}`
}

function toNumber(val) {
  const n = Number(val)
  return Number.isFinite(n) ? n : 0
}

function isStatusPass(stats) {
  const status = stats?.surveypointStatus
  return status === '合格' || status === '通过'
}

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
  const volUnit = stats?.volumeUnit ?? stats?.unit ?? 'm³'
  return {
    title: '土石方',
    sample: sampleName || '-',
    failed: !passed,
    rows: filterQualificationRows([
      {
        label: '土方开挖',
        scan: formatWithUnit(scanCut, volUnit),
        design: formatWithUnit(designCut, volUnit),
      },
      {
        label: '土方回填',
        scan: formatWithUnit(scanFill, volUnit),
        design: formatWithUnit(designFill, volUnit),
      },
      {
        label: '偏差',
        scan: `${sign}${formatWithUnit(deviation, volUnit)}`,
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
    ]),
  }
}

function buildLengthSummary(stats, sampleName, title, scanLabel = '长度') {
  const passed = isStatusPass(stats)
  const lenUnit = stats?.lengthUnit ?? stats?.unit ?? 'm'
  const devUnit = stats?.deviationUnit ?? stats?.unit ?? 'm'
  return {
    title,
    sample: sampleName || '-',
    failed: !passed,
    rows: filterQualificationRows([
      {
        label: scanLabel,
        scan: formatWithUnit(
          stats?.surveypointLength ?? stats?.measurement,
          lenUnit,
        ),
        design: formatWithUnit(stats?.designValue, lenUnit),
      },
      {
        label: '偏差',
        scan: formatWithUnit(stats?.deviationValue, devUnit),
        merged: true,
        tone: passed ? undefined : 'fail',
      },
      {
        label: '校验结果',
        scan: stats?.surveypointStatus ?? '-',
        merged: true,
        tone: passed ? 'pass' : 'fail',
      },
    ]),
  }
}

function buildPathOffsetSummary(stats, sampleName) {
  const passed = isStatusPass(stats)
  const offsetCount = stats?.offsetCount ?? stats?.offsetNumber ?? stats?.offsetNum
  const areaUnit = stats?.areaUnit ?? stats?.unit ?? '㎡'
  const devUnit = stats?.deviationUnit ?? stats?.unit ?? '㎡'
  return {
    title: '路径偏移',
    sample: sampleName || '-',
    failed: !passed,
    rows: filterQualificationRows([
      {
        label: '面积',
        scan: formatWithUnit(
          stats?.constructionArea ?? stats?.surveypointArea,
          areaUnit,
        ),
        design: formatWithUnit(
          stats?.designArea ?? stats?.designValue,
          areaUnit,
        ),
      },
      {
        label: '偏差',
        scan: formatWithUnit(stats?.deviationValue, devUnit),
        merged: true,
        tone: passed ? undefined : 'fail',
      },
      { label: '偏移处数', scan: offsetCount ?? '-', merged: true },
      {
        label: '偏移面积',
        scan: formatWithUnit(stats?.offsetArea, areaUnit),
        merged: true,
      },
      {
        label: '校验结果',
        scan: stats?.surveypointStatus ?? '-',
        merged: true,
        tone: passed ? 'pass' : 'fail',
      },
    ]),
  }
}

function buildAreaSummary(stats, sampleName) {
  const passed = isStatusPass(stats)
  const areaUnit = stats?.areaUnit ?? stats?.unit ?? '㎡'
  const devUnit = stats?.deviationUnit ?? stats?.unit ?? '㎡'
  return {
    title: '建筑面积',
    sample: sampleName || '-',
    failed: !passed,
    rows: filterQualificationRows([
      {
        label: '建筑面积',
        scan: formatWithUnit(stats?.surveypointArea, areaUnit),
        design: formatWithUnit(stats?.designValue, areaUnit),
      },
      {
        label: '偏差',
        scan: formatWithUnit(stats?.deviationValue, devUnit),
        merged: true,
        tone: passed ? undefined : 'fail',
      },
      {
        label: '校验结果',
        scan: stats?.surveypointStatus ?? '-',
        merged: true,
        tone: passed ? 'pass' : 'fail',
      },
    ]),
  }
}

function summaryCellClass(row) {
  if (row.tone === 'pass') return 'smp--pass'
  if (row.tone === 'fail') return 'smp--fail'
  if (row.label === '偏差' && cardFailed.value) return 'smp__td--alert'
  return row.merged ? '' : 'smp__td--scan'
}
</script>

<style scoped>
.smp {
  --smp-title: #26292E;
  --smp-text: #081422;
  --smp-muted: #80868D;
  --smp-fail: #EB4444;
  --smp-pass: #16BB87;
  --smp-brand: #1677FF;
  --smp-line: rgba(8, 20, 34, 0.04);
  position: fixed;
  box-sizing: border-box;
  width: 394px;
  background: linear-gradient(
    165.87deg,
    rgba(242, 249, 255, 0.9) 6.82%,
    rgba(242, 249, 255, 0.72) 93.59%
  );
  border-radius: 6px;
  color: var(--smp-text);
  font-family: 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif;
  font-size: 12px;
  z-index: 2000;
  backdrop-filter: blur(2px);
  overflow: hidden;
  pointer-events: auto;
  transform: translate(-50%, calc(-100% - 10px));
}
.smp--center {
  left: 12px;
  top: calc(var(--vis-header-height, 56px) + 23px + 40px + 23px);
  transform: none;
}
.smp__stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px 8px;
  padding: 16px 16px 0;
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
  margin: 16px;
  border-radius: 4px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.9);
}
.smp__table {
  width: 100%;
  border-collapse: collapse;
  border-style: hidden;
  table-layout: fixed;
}
.smp__th {
  width: 25%;
  height: 30px;
  background: #F5F7FA;
  color: var(--smp-title);
  font-size: 12px;
  font-weight: 400;
  text-align: left;
  padding: 4px 16px;
  border: 1px solid var(--smp-line);
}
.smp__td {
  text-align: left;
  padding: 4px 16px;
  border: 1px solid var(--smp-line);
  color: var(--smp-text);
  font-size: 12px;
  line-height: 20px;
  vertical-align: middle;
}
.smp__td--point {
  text-align: center;
  font-weight: 600;
  color: var(--smp-text);
  background: transparent;
}
.smp__td--scan { color: var(--smp-brand); }
.smp__td--ok { color: var(--smp-pass); }
.smp__td--result { font-weight: 600; }
.smp__td--alert { color: var(--smp-fail); }
.smp__result {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.smp__result-icon {
  display: flex;
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}
.smp__result-icon svg { display: block; }
</style>