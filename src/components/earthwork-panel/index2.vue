<template>
  <div v-if="visible" class="earthwork-overlay">
    <div class="earthwork-panel">
      <IndicatorCardHeader :title="indicatorLabel || '土石方'" @close="$emit('close')" />

      <!-- 加载中 -->
      <div v-if="loading" class="loading-area">
        <el-skeleton :rows="5" animated />
      </div>

      <!-- 数据就绪 -->
      <table v-else class="earthwork-table" cellspacing="0" cellpadding="0">
        <thead>
          <tr>
            <th>采样</th>
            <th>指标</th>
            <th>扫描</th>
            <th>设计</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td
              :rowspan="earthworkRowSpan"
              class="sampling-cell"
              :class="passed ? 'pass' : 'fail'"
            >
              {{ roadName }}
            </td>
            <td class="label-cell">土方开挖</td>
            <td class="scan-cell">{{ fmt(scanCut) }}</td>
            <td>{{ fmt(designCut) }}</td>
          </tr>
          <tr>
            <td class="label-cell">土方回填</td>
            <td class="scan-cell">{{ fmt(scanFill) }}</td>
            <td>{{ fmt(designFill) }}</td>
          </tr>
          <tr>
            <td class="label-cell">偏差率</td>
            <td colspan="2" class="merged-cell" :class="{ fail: !passed }">{{ deviationRateStr }}</td>
          </tr>
          <tr v-if="SHOW_QUALIFICATION_FIELDS">
            <td class="label-cell">合格值</td>
            <td colspan="2" class="merged-cell">±2%</td>
          </tr>
          <tr v-if="SHOW_QUALIFICATION_FIELDS">
            <td class="label-cell">校验结果</td>
            <td colspan="2" :class="['merged-cell', 'result-cell', passed ? 'pass' : 'fail']">
              <span class="result-wrap">
                <span class="result-icon" aria-hidden="true">
                  <svg v-if="!passed" viewBox="0 0 14 14" width="14" height="14">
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
                {{ passed ? '通过' : '不通过' }}
              </span>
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

const earthworkRowSpan = SHOW_QUALIFICATION_FIELDS ? 5 : 3

const props = defineProps({
  visible:        { type: Boolean, default: false },
  loading:        { type: Boolean, default: false },
  roadName:       { type: String,  default: '' },
  tasks:          { type: Array,   default: () => [] },
  indicatorLabel: { type: String,  default: '' },
  comparisonIndicator: { type: Object,  default: null }, 
})

defineEmits(['close'])

// 设计值（固定）
const designCut  = computed(() => props.comparisonIndicator?.excavationDesignValue ?? 0)
const designFill = computed(() => props.comparisonIndicator?.backfillDesignValue   ?? 0)

// 设计合计
const designTotal = computed(() => designCut.value + designFill.value)

// 从每条任务的 callbackDataJson.volumeJson 中提取并求和
const parseVolume = (task, field) => {
  try {
    const d = JSON.parse(task.callbackDataJson)
    return Number(d?.volumeJson?.[field]) || 0
  } catch (err) {
    console.log(err)
    return 0
  }
}

const scanCut    = computed(() => props.comparisonIndicator?.excavationScanValue  ?? 0)
const scanFill   = computed(() => props.comparisonIndicator?.backfillScanValue    ?? 0)

// 扫描合计
const scanTotal = computed(() => scanCut.value + scanFill.value)

// 偏差率 = (扫描合计 - 设计合计) / 设计合计
const deviationRate = computed(() => {
  if (designTotal.value === 0) return 0
  return (scanTotal.value - designTotal.value) / designTotal.value
})

// 偏差率显示字符串，带正负号，保留两位小数
const deviationRateStr = computed(() => {
  const r = deviationRate.value * 100
  const sign = r >= 0 ? '+' : ''
  return `${sign}${r.toFixed(2)}%`
})

// 合格判断：偏差率绝对值 ≤ 2%
const passed = computed(() => Math.abs(deviationRate.value) <= 0.02)

// 数值格式化（保留两位小数）
const fmt = (val) => Number(val).toFixed(2)
</script>

<style scoped>
.earthwork-overlay {
  --smp-title: #26292E;
  --smp-text: #081422;
  --smp-muted: #80868D;
  --smp-fail: #EB4444;
  --smp-pass: #16BB87;
  --smp-brand: #1677FF;
  --smp-line: rgba(8, 20, 34, 0.04);
  position: absolute;
  top: 150px;
  left: 15px;
  z-index: 2000;
  pointer-events: none;
}

.earthwork-panel {
  pointer-events: all;
  box-sizing: border-box;
  width: 394px;
  background: linear-gradient(180deg, #F2F9FF 0%, rgba(242, 249, 255, 0.8) 100%);
  border: 1px solid rgba(255, 255, 255, 0.6);
  border-radius: 6px;
  overflow: hidden;
  font-family: 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif;
  backdrop-filter: blur(4px);
}

.earthwork-table {
  box-sizing: border-box;
  width: calc(100% - 32px);
  margin: 16px;
  border-collapse: collapse;
  border-style: hidden;
  table-layout: fixed;
  color: var(--smp-text);
  font-size: 12px;
  border-radius: 4px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.9);
}

.earthwork-table th,
.earthwork-table td {
  border: 1px solid var(--smp-line);
  padding: 4px 16px;
  text-align: left;
  line-height: 20px;
}

.earthwork-table th {
  width: 25%;
  height: 30px;
  background: #F5F7FA;
  color: var(--smp-title);
  font-weight: 400;
  font-size: 12px;
}

.sampling-cell {
  font-weight: 600;
  vertical-align: middle;
  text-align: center !important;
}
.sampling-cell.pass { color: var(--smp-pass); }
.sampling-cell.fail,
.merged-cell.fail { color: var(--smp-fail); }
.scan-cell { color: var(--smp-brand); }

.loading-area {
  padding: 20px 16px;
  min-height: 180px;
}

.result-cell {
  font-weight: 600;
  font-size: 12px;
}

.result-wrap {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.result-icon {
  display: flex;
  width: 14px;
  height: 14px;
}

.result-icon svg { display: block; }

.result-cell.pass { color: var(--smp-pass); }

.result-cell.fail { color: var(--smp-fail); }
</style>

