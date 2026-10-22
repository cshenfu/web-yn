<template>
  <div class="process-tab-group" role="radiogroup" aria-label="数据视图">
    <span class="process-tab-label">数据</span>
    <button
      v-for="tab in tabs"
      :key="tab.mode"
      type="button"
      class="process-tab-btn"
      :class="{
        'process-tab-btn--active': mode === tab.mode,
        'process-tab-btn--analysis': tab.mode === 'analysis',
      }"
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
  if (tab.mode === 'analysis') return true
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
  height: 32px;
  gap: 4px;
  padding: 4px 8px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.65);
  backdrop-filter: blur(13.591px);
  -webkit-backdrop-filter: blur(13.591px);
  box-sizing: border-box;
  white-space: nowrap;
}
.process-tab-label {
  font-size: 13px;
  color: #8C8C8C;
  margin-right: 2px;
  flex-shrink: 0;
}
.process-tab-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: #8C8C8C;
  font-size: 13px;
  font-weight: 400;
  cursor: pointer;
  line-height: 1.4;
}
.process-tab-eye {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  display: block;
}
.process-tab-btn--active {
  color: #0052d9;
  font-weight: 400;
}
.process-tab-btn:hover:not(:disabled) {
  background: #E8F2FF;
  color: #0052d9;
}
.process-tab-btn:disabled,
.process-tab-btn--analysis {
  color: #BBB;
  cursor: not-allowed;
  pointer-events: none;
}
</style>
