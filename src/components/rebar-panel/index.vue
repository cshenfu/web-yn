<template>
  <div v-if="visible" class="rebar-panel">
    <!-- 头部 -->
    <div class="rebar-panel__header">
      <span class="rebar-panel__title">钢筋数据</span>
      <button type="button" class="rebar-panel__close" aria-label="关闭" @click="$emit('close')">
        <svg viewBox="0 0 14 14" width="14" height="14">
          <path
            d="M3 3l8 8M11 3l-8 8"
            fill="none"
            stroke="currentColor"
            stroke-width="1.2"
            stroke-linecap="round"
          />
        </svg>
      </button>
    </div>

    <!-- 数据表格 -->
    <div class="rebar-panel__table-wrap">
      <table class="rebar-panel__table">
        <thead>
          <tr>
            <th class="rebar-panel__th" style="width: 45%;">指标</th>
            <th class="rebar-panel__th" style="width: 55%;">数值</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="rebar-panel__td rebar-panel__td--label">合格值</td>
            <td class="rebar-panel__td">{{ stats.qualificationBasis ?? '-' }}</td>
          </tr>
          <tr>
            <td class="rebar-panel__td rebar-panel__td--label">直径差值</td>
            <td class="rebar-panel__td">{{ formatValue(stats.diameterDeviationMm, 'mm') }}</td>
          </tr>
          <tr>
            <td class="rebar-panel__td rebar-panel__td--label">根数差值</td>
            <td class="rebar-panel__td">{{ stats.countDeviation ?? '-' }}</td>
          </tr>
          <tr v-if="stats.topScanVolumeM3 != null">
            <td class="rebar-panel__td rebar-panel__td--label">上部体积</td>
            <td class="rebar-panel__td">{{ stats.topScanVolumeM3 }} m³</td>
          </tr>
          <tr v-if="stats.bottomScanVolumeM3 != null">
            <td class="rebar-panel__td rebar-panel__td--label">下部体积</td>
            <td class="rebar-panel__td">{{ stats.bottomScanVolumeM3 }} m³</td>
          </tr>
          <tr>
            <td class="rebar-panel__td rebar-panel__td--label">校验结果</td>
            <td class="rebar-panel__td rebar-panel__td--result" :class="isFailed ? 'text-fail' : 'text-pass'">
              <span class="rebar-panel__result">
                <span class="rebar-panel__result-icon" aria-hidden="true">
                  <svg v-if="isFailed" viewBox="0 0 14 14" width="14" height="14">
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
                <span>{{ statusText }}</span>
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
  visible: { type: Boolean, default: false },
  x: { type: Number, default: 24 },
  y: { type: Number, default: 24 },
  comparisonIndicator: { type: Object, default: null },
})

defineEmits(['close'])

const stats = computed(() => props.comparisonIndicator ?? {})
const statusText = computed(() => stats.value.surveypointStatus ?? '-')
const isFailed = computed(() => statusText.value !== '合格' && statusText.value !== '-')

const formatValue = (val, unit = '') => {
  if (val == null || val === '') return '-'
  return `${val}${unit}`
}
</script>

<style scoped>
.rebar-panel {
  /* 完全复用 smp 的设计语言变量 */
  --smp-title: #26292E;
  --smp-text: #081422;
  --smp-muted: #80868D;
  --smp-fail: #EB4444;
  --smp-pass: #16BB87;
  --smp-brand: #1677FF;
  --smp-line: rgba(8, 20, 34, 0.04);

  position: fixed;
  left: 15px;
  top: 150px;
  z-index: 2000; /* 和 smp 层级保持一致 */
  width: 394px;  /* 和 smp 宽度一致 */
  box-sizing: border-box;
  
  /* 相同的半透明渐变毛玻璃背景 */
  background: linear-gradient(
    165.87deg,
    rgba(242, 249, 255, 0.9) 6.82%,
    rgba(242, 249, 255, 0.72) 93.59%
  );
  border-radius: 6px;
  color: var(--smp-text);
  font-family: 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif;
  font-size: 12px;
  backdrop-filter: blur(2px);
  overflow: hidden;
}

/* 头部 */
.rebar-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  padding-bottom: 12px;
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
  justify-content: center;
  transition: color 0.15s;
}

.rebar-panel__close:hover {
  color: var(--smp-text);
}

/* 表格容器 */
.rebar-panel__table-wrap {
  box-sizing: border-box;
  margin: 0 16px 16px;
  border-radius: 4px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.9);
}

/* 表格本体 */
.rebar-panel__table {
  width: 100%;
  border-collapse: collapse;
  border-style: hidden;
  table-layout: fixed;
}

.rebar-panel__th {
  height: 30px;
  background: #F5F7FA;
  color: var(--smp-title);
  font-size: 12px;
  font-weight: 400;
  text-align: left;
  padding: 4px 16px;
  border: 1px solid var(--smp-line);
}

.rebar-panel__td {
  text-align: left;
  padding: 4px 16px;
  border: 1px solid var(--smp-line);
  color: var(--smp-text);
  font-size: 12px;
  line-height: 20px;
  vertical-align: middle;
}

.rebar-panel__td--label {
  color: var(--smp-muted);
}

.rebar-panel__td--result {
  font-weight: 600;
}

.text-pass {
  color: var(--smp-pass) !important;
}

.text-fail {
  color: var(--smp-fail) !important;
}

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

.rebar-panel__result-icon svg {
  display: block;
}
</style>