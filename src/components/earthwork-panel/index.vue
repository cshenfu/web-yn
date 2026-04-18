<template>
    <div v-if="visible" class="earthwork-overlay">
      <div class="earthwork-panel">
        <div class="panel-header">
          <span>{{ indicatorLabel || '质量检验报告' }}</span>
          <button class="close-btn" @click="$emit('close')">×</button>
        </div>
  
        <table class="earthwork-table" cellspacing="0" cellpadding="0">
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
              <td>偏差</td>
              <td>{{ fmt(scanDeviation) }}</td>
              <td>{{ fmt(designDeviation) }}</td>
            </tr>
            <tr>
              <td>合格值</td>
              <td colspan="2" class="merged-cell">±2%</td>
            </tr>
            <tr>
              <td>校验结果</td>
              <td colspan="2" :class="['merged-cell', 'result-cell', allPassed ? 'pass' : 'fail']">
                {{ allPassed ? '通过' : '不通过' }}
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
    roadName:       { type: String,  default: '' },
    tiffData:       { type: Object,  default: null },
    indicatorLabel: { type: String,  default: '' },
  })
  
  defineEmits(['close'])
  
  // 设计值（固定）
  const designCut  = 10256
  const designFill = 456
  
  // 从 tiffData.cutFillZones 汇总扫描值
  const scanCut = computed(() => {
    const zones = props.tiffData?.cutFillZones ?? []
    return zones.reduce((sum, z) => sum + (z.cut_volume ?? 0), 0)
  })
  
  const scanFill = computed(() => {
    const zones = props.tiffData?.cutFillZones ?? []
    return zones.reduce((sum, z) => sum + (z.fill_volume ?? 0), 0)
  })
  
  // 偏差：扫描 与 设计 各自的 |开挖 - 回填|
  const scanDeviation   = computed(() => Math.abs(scanCut.value - scanFill.value))
  const designDeviation = computed(() => Math.abs(designCut - designFill))
  
  // 分项校验：与各自设计值对比，偏差率是否在 ±2% 以内
  const cutPassed = computed(() => {
    if (designCut === 0) return true
    return Math.abs(scanCut.value - designCut) / designCut <= 0.02
  })
  
  const fillPassed = computed(() => {
    if (designFill === 0) return true
    return Math.abs(scanFill.value - designFill) / designFill <= 0.02
  })
  
  // 整体校验：任一不通过则整体不通过
  const allPassed = computed(() => cutPassed.value && fillPassed.value)
  
  // 数值格式化（保留两位小数）
  const fmt = (val) => Number(val).toFixed(2)
  </script>
  
  <style scoped>
  .earthwork-overlay {
    position: absolute;
    top: 150px;
    left: 15px;
    width: 35%;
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
    margin: 15px;
    /* min-width: 260px; */
    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12);
    /* width: 30%; */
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
    font-size: 13px;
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
    font-size: 13px;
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
  
  .merged-cell {
    text-align: center;
  }
  
  .result-cell {
    font-weight: 700;
    font-size: 13px;
  }
  
  .result-cell.pass {
    color: #67c23a;
  }
  
  .result-cell.fail {
    color: #f56c6c;
  }
  </style>
  