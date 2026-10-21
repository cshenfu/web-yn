<template>
  <div class="process-tab-group" role="radiogroup" aria-label="数据视图">
    <span class="process-tab-label">数据</span>
    <button
      v-for="tab in tabs"
      :key="tab.mode"
      type="button"
      class="process-tab-btn"
      :class="{ 'process-tab-btn--active': mode === tab.mode }"
      role="radio"
      :aria-checked="mode === tab.mode"
      :disabled="isTabDisabled(tab)"
      @click="onTabClick(tab.mode)"
    >
      <svg
        class="process-tab-eye"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path fill="currentColor" :d="eyePath" />
        <path
          v-if="mode !== tab.mode"
          d="M3.21 4.24 L19.71 20.74"
          fill="none"
          stroke="currentColor"
          stroke-width="1.83"
          stroke-linecap="round"
        />
      </svg>
      {{ tab.label }}
    </button>
  </div>
</template>

<script setup>
const props = defineProps({
  mode: { type: String, default: 'current' },
  previousDisabled: { type: Boolean, default: true },
  analysisDisabled: { type: Boolean, default: true },
})

const emit = defineEmits(['change'])

const eyePath = [
  'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5',
  's9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5z',
  'M12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z',
  'm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z',
].join('')

const tabs = [
  { mode: 'current', label: '当前工序', disabledKey: null },
  { mode: 'previous', label: '上一工序', disabledKey: 'previousDisabled' },
  { mode: 'analysis', label: '指标分析', disabledKey: 'analysisDisabled' },
]

/**
 * 判断指定 tab 是否禁用。
 *
 * @param {{disabledKey: string|null}} tab - tab 配置
 * @returns {boolean} 禁用时为 true
 */
const isTabDisabled = (tab) => {
  if (!tab.disabledKey) return false
  return Boolean(props[tab.disabledKey])
}

/**
 * 点击数据条 tab，不可用项不向外抛事件。
 *
 * @param {'current'|'previous'|'analysis'} nextMode - 目标视图
 * @returns {void}
 */
const onTabClick = (nextMode) => {
  if (nextMode === props.mode) return
  const tab = tabs.find((item) => item.mode === nextMode)
  if (tab && isTabDisabled(tab)) return
  emit('change', nextMode)
}
</script>

<style scoped>
.process-tab-group {
  display: flex;
  align-items: center;
  align-self: stretch;
  gap: 4px;
  padding: 5px 10px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.7);
  box-sizing: border-box;
  white-space: nowrap;
}
.process-tab-label {
  font-size: 13px;
  color: #666;
  margin-right: 2px;
  flex-shrink: 0;
}
.process-tab-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: #555;
  font-size: 13px;
  cursor: pointer;
  line-height: 1.4;
  transition: background 0.15s, color 0.15s;
}
.process-tab-eye {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
  display: block;
}
.process-tab-btn--active {
  color: #266fff;
  font-weight: 600;
}
.process-tab-btn:hover:not(:disabled) {
  background: rgba(38, 111, 255, 0.10);
  color: #266fff;
}
.process-tab-btn:disabled {
  color: #bbb;
  cursor: not-allowed;
}
</style>
