<template>
  <div v-if="visible" class="earthwork-overlay">
    <div class="earthwork-panel">
      <div class="panel-header">
        <span>{{ indicatorLabel || '质量检验报告' }}</span>
        <button class="close-btn" @click="$emit('close')">×</button>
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
            <td rowspan="5" class="sampling-cell">{{ roadName }}</td>
            <td>土方开挖</td>
            <td>{{ fmt(scanCut) }}</td>
            <td>{{ fmt(designCut) }}</td>
          </tr>
          <tr>
            <td>土方回填</td>
            <td>{{ fmt(scanFill) }}</td>
            <td>{{ fmt(designFill) }}</td>
          </tr>
          <tr>
            <td>偏差率</td>
            <td colspan="2" class="merged-cell">{{ deviationRateStr }}</td>
          </tr>
          <tr>
            <td>合格值</td>
            <td colspan="2" class="merged-cell">±2%</td>
          </tr>
          <tr>
            <td>校验结果</td>
            <td colspan="2" :class="['merged-cell', 'result-cell', passed ? 'pass' : 'fail']">
              {{ passed ? '通过' : '不通过' }}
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
  position: absolute;
  top: 150px;
  left: 15px;
  width: 25%;
  z-index: 2000;
  pointer-events: none;
  background-color: rgba(255, 255, 255, 0.12);
  border-radius: 10px;
}

.earthwork-panel {
  pointer-events: all;
  background: #fff;
  border: 1px solid #e4e7ed;
  border-radius: 8px;
  overflow: hidden;
  min-width: 460px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12);
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: #f5f7fa;
  border-bottom: 1px solid #e4e7ed;
  color: #303133;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.5px;
}

.close-btn {
  background: none;
  border: none;
  color: #909399;
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
  padding: 0 4px;
  transition: color 0.2s;
}

.close-btn:hover {
  color: #303133;
}

.earthwork-table {
  width: 100%;
  border-collapse: collapse;
  color: #303133;
  font-size: 12px;
}

.earthwork-table th,
.earthwork-table td {
  border: 1px solid #e4e7ed;
  padding: 10px 16px;
  text-align: center;
}

.earthwork-table th {
  background: #f5f7fa;
  color: #606266;
  font-weight: 600;
  font-size: 12px;
}

.earthwork-table tbody tr:hover td {
  background: #f5f7fa;
}

.sampling-cell {
  font-weight: 600;
  color: #303133;
  vertical-align: middle;
  text-align: center;
  background: #f5f7fa;
}

.loading-area {
  padding: 20px 24px;
  min-height: 180px;
}

.merged-cell {
  text-align: center;
}

.result-cell {
  font-weight: 700;
  font-size: 12px;
}

.result-cell.pass {
  color: #67c23a;
}

.result-cell.fail {
  color: #f56c6c;
}
</style>
