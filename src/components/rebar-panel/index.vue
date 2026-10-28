<template>
    <div
      v-if="visible && rows.length"
      class="rebar-panel"
      :style="panelStyle"
    >
      <IndicatorCardHeader title="钢筋数据" @close="$emit('close')" />
  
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
                  :class="{ 'is-fail': isFailed }"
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
            <tr v-if="SHOW_QUALIFICATION_FIELDS" class="summary-row">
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
            <tr v-if="SHOW_QUALIFICATION_FIELDS" class="summary-row">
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
  import IndicatorCardHeader from '@/components/indicator-card-header/index.vue'
  import { SHOW_QUALIFICATION_FIELDS } from '@/utils/potreeIndicatorCardConfig.js'
  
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
    --rp-line: rgba(8, 20, 34, 0.04);
    position: fixed;
    z-index: 2200;
    width: min(640px, calc(100vw - 32px));
    max-height: calc(100vh - 32px);
    overflow: hidden;
    box-sizing: border-box;
    color: #081422;
    font-family: 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif;
    background: linear-gradient(180deg, #F2F9FF 0%, rgba(242, 249, 255, 0.8) 100%);
    border: 1px solid rgba(255, 255, 255, 0.6);
    border-radius: 6px;
    backdrop-filter: blur(4px);
  }
  
  .rebar-panel__table-wrap {
    max-height: calc(100vh - 120px);
    margin: 16px;
    overflow: auto;
    border-radius: 4px;
    background: rgba(255, 255, 255, 0.9);
  }
  
  .rebar-panel__table {
    width: 100%;
    border-collapse: collapse;
    border-style: hidden;
    table-layout: fixed;
    font-size: 12px;
  }
  
  .rebar-panel__table th,
  .rebar-panel__table td {
    padding: 4px 16px;
    line-height: 20px;
    text-align: left;
    vertical-align: middle;
    border: 1px solid var(--rp-line);
  }
  
  .rebar-panel__table th {
    height: 30px;
    font-weight: 400;
    color: #26292E;
    background: #F5F7FA;
  }
  
  .sample-col { width: 19%; }
  .indicator-col { width: 19%; }
  .sample-cell {
    text-align: center !important;
    font-weight: 600;
    color: #16BB87;
  }
  
  .is-fail { color: #EB4444; }
  .is-pass { color: #16BB87; font-weight: 600; }
  </style>