<template>
    <div
      v-if="visible && rows.length"
      class="rebar-panel"
      :style="panelStyle"
    >
      <div class="rebar-panel__header">
        <span>钢筋数据</span>
        <button type="button" aria-label="关闭" @click="$emit('close')">×</button>
      </div>
  
      <div class="rebar-panel__table-wrap">
        <table class="rebar-panel__table">
          <thead>
            <tr>
              <th rowspan="2" class="sample-col">采样</th>
              <th rowspan="2" class="indicator-col">指标</th>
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
          <tbody>
            <template v-for="(group, groupIndex) in rows" :key="group.key">
              <tr v-for="(row, rowIndex) in group.rows" :key="`${group.key}-${rowIndex}`">
                <td
                  v-if="groupIndex === 0 && rowIndex === 0"
                  class="sample-cell"
                  :rowspan="totalDetailRows"
                >
                  {{ sampleName }}
                </td>
                <td
                  v-if="rowIndex === 0"
                  class="indicator-cell"
                  :rowspan="group.rows.length"
                >
                  {{ group.indicatorName }}
                </td>
                <td :class="{ 'is-fail': row.diameterFail }">
                  {{ formatDiameter(row.scan?.diameterMm) }}
                </td>
                <td :class="{ 'is-fail': row.countFail }">
                  {{ formatCount(row.scan?.count) }}
                </td>
                <td :class="{ 'is-fail': row.diameterFail }">
                  {{ formatDiameter(row.design?.diameterMm) }}
                </td>
                <td :class="{ 'is-fail': row.countFail }">
                  {{ formatCount(row.design?.count) }}
                </td>
              </tr>
            </template>
            <tr class="summary-row">
              <td></td>
              <td>合格值</td>
              <td colspan="4">{{ qualificationBasis }}</td>
            </tr>
            <tr class="summary-row">
              <td></td>
              <td>直径差值</td>
              <td colspan="4">{{ diameterDeviation }}</td>
            </tr>
            <tr class="summary-row">
              <td></td>
              <td>根数差值</td>
              <td colspan="4">{{ countDeviation }}</td>
            </tr>
            <tr class="summary-row">
              <td></td>
              <td>校验结果</td>
              <td
                colspan="4"
                :class="{ 'is-fail': isFailed, 'is-pass': !isFailed }"
              >
                {{ statusText }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </template>
  
  <script setup>
  import { computed } from 'vue'
  
  const props = defineProps({
    visible: { type: Boolean, default: false },
    x: { type: Number, default: 24 },
    y: { type: Number, default: 24 },
    comparisonIndicator: { type: Object, default: null },
  })
  
  defineEmits(['close'])
  
  const stats = computed(() => props.comparisonIndicator ?? {})
  const sampleName = computed(() => stats.value.sampleName ?? '风机钢筋笼')
  const qualificationBasis = computed(() => stats.value.qualificationBasis ?? '设计值')
  const statusText = computed(() => stats.value.surveypointStatus ?? '-')
  const isFailed = computed(() => statusText.value === '不合格')
  
  const formatDiameter = (value) => {
    if (value == null || value === '') return '-'
    return `${value}mm`
  }
  
  const formatCount = (value) => {
    if (value == null || value === '') return '-'
    return value
  }
  
  const alignSpecs = (scanSpecs = [], designSpecs = []) => {
    const length = Math.max(scanSpecs.length, designSpecs.length, 1)
    return Array.from({ length }, (_, index) => {
      const scan = scanSpecs[index] ?? null
      const design = designSpecs[index] ?? null
      return {
        scan,
        design,
        // A row is highlighted only when both sides provide a value and differ.
        diameterFail:
          scan?.diameterMm != null &&
          design?.diameterMm != null &&
          Number(scan.diameterMm) !== Number(design.diameterMm),
        countFail:
          scan?.count != null &&
          design?.count != null &&
          Number(scan.count) !== Number(design.count),
      }
    })
  }
  
  const rows = computed(() =>
    (stats.value.rebarGroups ?? []).map((group, index) => ({
      key: `${group.layer ?? 'layer'}-${group.rebarType ?? 'type'}-${index}`,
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
  
  const panelStyle = computed(() => ({
    left: `${Math.max(16, Math.min(props.x + 16, window.innerWidth - 720))}px`,
    top: `${Math.max(16, Math.min(props.y + 16, window.innerHeight - 620))}px`,
  }))
  </script>
  
  <style scoped>
  .rebar-panel {
    position: fixed;
    z-index: 2200;
    width: min(664px, calc(100vw - 32px));
    max-height: calc(100vh - 32px);
    overflow: hidden;
    padding: 18px 24px 24px;
    box-sizing: border-box;
    color: #242424;
    background: #fff;
    border: 1px solid #d9d9d9;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.16);
  }
  
  .rebar-panel__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 28px;
    margin-bottom: 14px;
    font-size: 18px;
    font-weight: 600;
  }
  
  .rebar-panel__header button {
    padding: 0;
    color: #777;
    font-size: 28px;
    line-height: 24px;
    background: transparent;
    border: 0;
    cursor: pointer;
  }
  
  .rebar-panel__table-wrap {
    max-height: calc(100vh - 120px);
    overflow: auto;
  }
  
  .rebar-panel__table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
    font-size: 16px;
  }
  
  .rebar-panel__table th,
  .rebar-panel__table td {
    height: 38px;
    padding: 4px 8px;
    text-align: center;
    vertical-align: middle;
    border: 1px solid #c8c8c8;
  }
  
  .rebar-panel__table th {
    font-weight: 400;
    background: #fff;
  }
  
  .sample-col { width: 19%; }
  .indicator-col { width: 19%; }
  .sample-cell,
  .indicator-cell { font-size: 16px; }
  
  .summary-row td:first-child,
  .summary-row td:nth-child(2) {
    text-align: left;
  }
  
  .is-fail { color: #f0445b; }
  .is-pass { color: #20a05a; }
  </style>