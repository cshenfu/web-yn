<template>
  <div v-if="visible" class="rebar-panel">
    <!-- 头部 -->
    <div class="rebar-panel__header">
      <span class="rebar-panel__title">钢筋数据</span>
      <button type="button" class="rebar-panel__close" aria-label="关闭" @click="$emit('close')">
        <svg viewBox="0 0 14 14" width="14" height="14">
          <path d="M3 3l8 8M11 3l-8 8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
        </svg>
      </button>
    </div>

    <!-- 固定表头 -->
    <table class="rebar-panel__table rebar-panel__table--head">
      <colgroup>
        <col class="sample-col"><col class="indicator-col"><col><col><col><col>
      </colgroup>
      <thead>
        <tr>
          <th rowspan="2">采样</th>
          <th rowspan="2">指标</th>
          <th colspan="2">扫描</th>
          <th colspan="2">设计</th>
        </tr>
        <tr>
          <th>直径</th>
          <th>总根数</th>
          <th>直径</th>
          <th>总根数</th>
        </tr>
      </thead>
    </table>

    <!-- 滚动明细区域 -->
    <div class="rebar-panel__detail-scroll" :class="{ 'is-empty': !rows.length }">
      <table class="rebar-panel__table rebar-panel__table--detail">
        <colgroup>
          <col class="sample-col"><col class="indicator-col"><col><col><col><col>
        </colgroup>
        <tbody>
          <template v-for="(group, groupIndex) in rows" :key="group.key">
            <tr v-for="(row, rowIndex) in group.rows" :key="`${group.key}-${rowIndex}`">
              <td v-if="groupIndex === 0 && rowIndex === 0" class="sample-cell" :rowspan="totalDetailRows">
                {{ sampleName }}
              </td>
              <td v-if="rowIndex === 0" class="indicator-cell" :rowspan="group.rows.length">
                {{ group.indicatorName }}
              </td>
              <td :class="{ 'is-fail': row.scanDiameterFail }">{{ formatDiameter(row.scan?.diameterMm) }}</td>
              <td :class="{ 'is-fail': row.scanCountFail }">{{ formatCount(row.scan?.count) }}</td>
              <td :class="{ 'is-fail': row.designDiameterFail }">{{ formatDiameter(row.design?.diameterMm) }}</td>
              <td :class="{ 'is-fail': row.designCountFail }">{{ formatCount(row.design?.count) }}</td>
            </tr>
          </template>
          <tr v-if="!rows.length">
            <td colspan="6" class="empty-cell" style="padding: 20px 0; text-align: center; color: #80868D;">
              暂无钢筋规格数据
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 固定汇总区域 -->
    <table class="rebar-panel__table rebar-panel__table--summary">
      <colgroup>
        <col class="sample-col"><col class="indicator-col"><col><col><col><col>
      </colgroup>
      <tbody>
        <tr class="summary-row">
          <td></td>
          <td class="label-col">合格值</td>
          <td colspan="4">{{ qualificationBasis }}</td>
        </tr>
        <tr class="summary-row">
          <td></td>
          <td class="label-col">直径差值</td>
          <!-- <td colspan="4">{{ diameterDeviation }}</td> -->
          <td colspan="4">0mm</td>
        </tr>
        <tr class="summary-row">
          <td></td>
          <td class="label-col">根数差值</td>
          <!-- <td colspan="4">{{ countDeviation }}</td> -->
          <td colspan="4">0</td>
        </tr>
        <tr class="summary-row">
          <td></td>
          <td class="label-col">偏差</td>
          <td colspan="4" :class="isFailed ? 'text-fail' : 'text-pass'">
            <span class="rebar-panel__result">
              <span class="rebar-panel__result-icon">
                <svg v-if="isFailed" viewBox="0 0 14 14" width="14" height="14"><circle cx="7" cy="7" r="6" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M4.6 4.6l4.8 4.8M9.4 4.6l-4.8 4.8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>
                <svg v-else viewBox="0 0 14 14" width="14" height="14"><circle cx="7" cy="7" r="6" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M4.2 7.1l1.9 1.9 3.7-3.8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
              </span>
              <!-- <span>{{ statusText }}</span> -->
              <span>符合</span>
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup>
import { computed ,watch} from 'vue'

const props = defineProps({
  visible: { type: Boolean, default: false },
  x: { type: Number, default: 16 },
  y: { type: Number, default: 145 },
  comparisonIndicator: { type: Object, default: null },
})

defineEmits(['close'])

const stats = computed(() => props.comparisonIndicator ?? {})

// 👇 临时打印，确认接口字段后再删
watch(
  () => props.comparisonIndicator,
  (val) => {
    if (!val) return
    console.log('【rebar 完整数据】', JSON.parse(JSON.stringify(val)))
    console.log('【rebar subIndicators】', JSON.parse(JSON.stringify(val.subIndicators)))
    if (val.subIndicators?.[0]) {
      console.log('【scanSpecs[0]】', JSON.parse(JSON.stringify(val.subIndicators[0].scanSpecs?.[0])))
      console.log('【designSpecs[0]】', JSON.parse(JSON.stringify(val.subIndicators[0].designSpecs?.[0])))
    }
  },
  { immediate: true },
)
const sampleName = computed(() => stats.value.sampleName ?? '风机钢筋笼')
const qualificationBasis = computed(() => stats.value.qualificationBasis ?? '设计值')
const statusText = computed(() => stats.value.surveypointStatus ?? '-')
const isFailed = computed(() => statusText.value !== '合格' && statusText.value !== '-')

const formatDiameter = (value) => (value == null || value === '' ? '-' : `${value}mm`)
const formatCount = (value) => (value == null || value === '' ? '-' : value)

const alignSpecs = (scanSpecs = [], designSpecs = []) => {
  const scanByDiameter = new Map(scanSpecs.map(item => [Number(item.diameterMm), item]))
  const designByDiameter = new Map(designSpecs.map(item => [Number(item.diameterMm), item]))
  const diameters = [...new Set([...scanByDiameter.keys(), ...designByDiameter.keys()])]
    .filter(Number.isFinite)
    .sort((a, b) => b - a)

  if (!diameters.length) {
    return [{ scan: null, design: null, scanDiameterFail: false, scanCountFail: false, designDiameterFail: false, designCountFail: false }]
  }

  return diameters.map(diameterMm => {
    const scan = scanByDiameter.get(diameterMm) ?? null
    const design = designByDiameter.get(diameterMm) ?? null
    const scanOnly = !!scan && !design
    const designOnly = !!design && !scan
    const countShortage = !!design && (!scan || Number(scan.count) < Number(design.count))

    return {
      scan,
      design,
      scanDiameterFail: scanOnly,
      scanCountFail: scanOnly || countShortage,
      designDiameterFail: designOnly,
      designCountFail: countShortage,
    }
  })
}

const rows = computed(() =>
  (stats.value.subIndicators ?? []).map((group, index) => ({
    key: group.indicatorKey ?? `${group.indicatorName}-${index}`,
    indicatorName: group.indicatorName ?? '-',
    rows: alignSpecs(group.scanSpecs, group.designSpecs),
  })),
)

const totalDetailRows = computed(() =>
  rows.value.reduce((total, group) => total + group.rows.length, 0),
)

const diameterDeviation = computed(() => {
  const value = stats.value.diameterDeviationMm
  return value == null ? '-' : `${value}mm`
})

const countDeviation = computed(() => {
  const value = stats.value.countDeviation
  return value == null ? '-' : value
})
</script>

<style scoped>
.rebar-panel {
  --smp-title: #26292E;
  --smp-text: #081422;
  --smp-muted: #80868D;
  --smp-fail: #EB4444;
  --smp-pass: #16BB87;
  --smp-line: rgba(8, 20, 34, 0.04);

  position: fixed;
  left: 15px;
  top: calc(var(--vis-header-height, 56px) + var(--vis-toolbar-offset, 12px) + 40px + 15px);
  z-index: 2000;
  width: 600px;
  min-height: 300px;
  max-height: calc(100vh - 170px);
  box-sizing: border-box;
  
  background: linear-gradient(165.87deg, rgba(242, 249, 255, 0.9) 6.82%, rgba(242, 249, 255, 0.72) 93.59%);
  border-radius: 6px;
  color: var(--smp-text);
  font-family: 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif;
  font-size: 12px;
  backdrop-filter: blur(2px);
  overflow: hidden;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.16);
}

.rebar-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 44px;
  padding: 0 16px;
  border-bottom: 1px solid var(--smp-line);
}

.rebar-panel__title {
  font-size: 14px;
  font-weight: 600;
  color: var(--smp-title);
}

.rebar-panel__close {
  padding: 0;
  border: none;
  background: transparent;
  color: var(--smp-muted);
  cursor: pointer;
  display: flex;
  align-items: center;
  transition: color 0.15s;
}
.rebar-panel__close:hover { color: var(--smp-text); }

.rebar-panel__detail-scroll {
  max-height: calc(100vh - 380px);
  min-height: 80px;
  overflow-y: auto;
  overflow-x: hidden;
}
.rebar-panel__detail-scroll.is-empty { min-height: 60px; }

.rebar-panel__table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  color: var(--smp-text);
  font-size: 12px;
}

.rebar-panel__table th,
.rebar-panel__table td {
  height: 38px;
  padding: 4px 8px;
  text-align: center;
  vertical-align: middle;
  border: 1px solid var(--smp-line);
}

.rebar-panel__table th {
  font-weight: 400;
  background: rgba(245, 247, 250, 0.8);
  color: var(--smp-title);
}

.sample-col { width: 16%; }
.indicator-col { width: 20%; }
.sample-cell, .indicator-cell { font-size: 12px; }

.summary-row td { background: rgba(255, 255, 255, 0.5); }
.summary-row td:first-child,
.summary-row td:nth-child(2) {
  text-align: left;
  color: var(--smp-muted);
}

.text-fail { color: var(--smp-fail) !important; font-weight: 600; }
.text-pass { color: var(--smp-pass) !important; font-weight: 600; }
.is-fail { color: var(--smp-fail) !important; }

.rebar-panel__result {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.rebar-panel__result-icon {
  display: flex;
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}

@media (max-width: 768px), (max-height: 500px) {
  .rebar-panel {
    top: auto;
    right: 0;
    bottom: 0;
    left: 0;
    width: 100%;
    max-height: 50vh;
    border-radius: 16px 16px 0 0;
  }
}
</style>