<template>
  <div v-if="visible" class="earthwork-overlay">
    <div class="earthwork-panel">
      <div class="panel-header">
        <span class="panel-title-wrap">
          <span class="panel-caret" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="16" height="16">
              <defs>
                <linearGradient id="ewCaretGrad" x1="0%" y1="50%" x2="100%" y2="50%">
                  <stop offset="0%" stop-color="#0956F8" stop-opacity="0.35" />
                  <stop offset="55%" stop-color="#2B7BFF" />
                  <stop offset="100%" stop-color="#5BA0FF" />
                </linearGradient>
              </defs>
              <path d="M4 2L14 8L4 14V2Z" fill="url(#ewCaretGrad)" />
            </svg>
          </span>
          <span>{{ indicatorLabel || '土石方' }}</span>
        </span>
        <button class="close-btn" type="button" aria-label="关闭" @click="$emit('close')">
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
            <td rowspan="5" class="sampling-cell" :class="{ fail: !passed }">{{ roadName }}</td>
            <td class="label-cell">土方开挖</td>
            <td>{{ fmt(scanCut) }}</td>
            <td>{{ fmt(designCut) }}</td>
          </tr>
          <tr>
            <td class="label-cell">土方回填</td>
            <td>{{ fmt(scanFill) }}</td>
            <td>{{ fmt(designFill) }}</td>
          </tr>
          <tr>
            <td class="label-cell">偏差率</td>
            <td colspan="2" class="merged-cell" :class="{ fail: !passed }">{{ deviationRateStr }}</td>
          </tr>
          <tr>
            <td class="label-cell">合格值</td>
            <td colspan="2" class="merged-cell">±2%</td>
          </tr>
          <tr>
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
  --smp-pass: #2BA471;
  --smp-brand: #0052D9;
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
  border: 0;
  border-top: 1px solid rgba(255, 255, 255, 0.85);
  border-radius: 4px;
  overflow: hidden;
  font-family: 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif;
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 36px;
  padding: 5px 9px;
  color: var(--smp-title);
  font-size: 16px;
  font-weight: 500;
  line-height: 22px;
  background: linear-gradient(
    90deg,
    rgba(9, 86, 248, 0.15) 0%,
    rgba(9, 86, 248, 0.0001) 100%
  );
}

.panel-title-wrap {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.panel-caret {
  display: flex;
  color: var(--smp-brand);
  width: 16px;
  height: 16px;
}

.panel-caret svg { display: block; }

.close-btn {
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

.close-btn svg { display: block; }

.close-btn:hover { color: var(--smp-title); }

.earthwork-table {
  box-sizing: border-box;
  width: calc(100% - 32px);
  margin: 16px;
  border-collapse: collapse;
  table-layout: fixed;
  color: var(--smp-text);
  font-size: 12px;
  border: 1px solid var(--smp-line);
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.72);
}

.earthwork-table th,
.earthwork-table td {
  border: 1px solid var(--smp-line);
  padding: 4px 6px;
  text-align: center;
  line-height: 20px;
}

.earthwork-table th {
  background: transparent;
  color: var(--smp-muted);
  font-weight: 400;
  font-size: 12px;
}

.sampling-cell {
  font-weight: 600;
  color: var(--smp-text);
  vertical-align: middle;
  text-align: center;
}
.sampling-cell.fail,
.merged-cell.fail { color: var(--smp-fail); }
.label-cell {
  text-align: left;
  padding-left: 12px;
}

.loading-area {
  padding: 20px 16px;
  min-height: 180px;
}

.merged-cell { text-align: center; }

.result-cell {
  font-weight: 400;
  font-size: 12px;
}

.result-wrap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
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
