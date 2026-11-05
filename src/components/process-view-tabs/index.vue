<template>
  <div class="process-tab-group" role="group" aria-label="点云视图">
    <span class="process-tab-label">点云</span>
    <button
      v-for="tab in tabs"
      :key="tab.mode"
      type="button"
      class="process-tab-btn"
      :class="{ 'process-tab-btn--active': isTabActive(tab.mode) }"
      :aria-pressed="isTabActive(tab.mode)"
      :disabled="isTabDisabled(tab)"
      :title="tabTitle(tab)"
      @click="onTabClick(tab.mode)"
    >
      <span class="process-tab-chip">
        <svg
          class="process-tab-eye"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path fill="currentColor" :d="eyePath" />
          <path
            v-if="!isTabActive(tab.mode)"
            d="M3.21 4.24 L19.71 20.74"
            fill="none"
            stroke="currentColor"
            stroke-width="1.83"
            stroke-linecap="round"
          />
        </svg>
        {{ tab.label }}
      </span>
    </button>
  </div>
</template>

<script setup>
const props = defineProps({
  beforeActive: { type: Boolean, default: false },
  afterActive: { type: Boolean, default: false },
  splitActive: { type: Boolean, default: false },
  beforeDisabled: { type: Boolean, default: true },
  afterDisabled: { type: Boolean, default: true },
  splitDisabled: { type: Boolean, default: true },
})

const emit = defineEmits(['change'])

const eyePath = [
  'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5',
  's9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5z',
  'M12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z',
  'm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z',
].join('')

const tabs = [
  { mode: 'after', label: '施工后', disabledKey: 'afterDisabled' },
  { mode: 'before', label: '施工前', disabledKey: 'beforeDisabled' },
  { mode: 'split', label: '分屏比对', disabledKey: 'splitDisabled' },
]

/**
 * 判断指定 tab 是否处于勾选 / 开启状态。
 *
 * @param {'before'|'after'|'split'} mode - tab 标识
 * @returns {boolean} 开启时为 true
 */
const isTabActive = (mode) => {
  if (mode === 'before') return props.beforeActive
  if (mode === 'after') return props.afterActive
  return props.splitActive
}

/**
 * 判断指定 tab 是否禁用。
 *
 * @param {{disabledKey: string}} tab - tab 配置
 * @returns {boolean} 禁用时为 true
 */
const isTabDisabled = (tab) => Boolean(props[tab.disabledKey])

/**
 * 分屏按钮的悬停说明，其余 tab 不展示 title。
 *
 * @param {{mode: string}} tab - tab 配置
 * @returns {string} 悬停文案
 */
const tabTitle = (tab) => {
  if (tab.mode !== 'split') return ''
  if (props.splitDisabled) return '当前工序没有施工前点云，无法分屏'
  return props.splitActive ? '退出分屏比对' : '分屏比对'
}

/**
 * 点击数据条 tab，不可用项不向外抛事件。
 *
 * @param {'before'|'after'|'split'} nextMode - 目标视图
 * @returns {void}
 */
const onTabClick = (nextMode) => {
  const tab = tabs.find((item) => item.mode === nextMode)
  if (tab && isTabDisabled(tab)) return
  emit('change', nextMode)
}
</script>

<style scoped>
.process-tab-group {
  display: flex;
  align-items: center;
  height: var(--mf-control-height, 40px);
  gap: 4px;
  padding: 4px 8px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.65);
  backdrop-filter: blur(13.591px);
  box-sizing: border-box;
  white-space: nowrap;
  font-family: var(--mf-font, 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif);
}
.process-tab-label {
  font-family: inherit;
  font-size: 14px;
  font-weight: 400;
  line-height: 14px;
  color: var(--mf-text, #081422);
  margin-right: 2px;
  flex-shrink: 0;
}
.process-tab-btn {
  display: flex;
  align-items: center;
  padding: 0;
  border: none;
  border-radius: 3px;
  background: transparent;
  color: var(--mf-text, #081422);
  font-family: inherit;
  font-size: 14px;
  font-weight: 400;
  line-height: 16px;
  cursor: pointer;
}
.process-tab-chip {
  display: flex;
  align-items: center;
  gap: 5px;
  height: 24px;
  padding: 2px 6px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.4);
  box-sizing: border-box;
  white-space: nowrap;
}
.process-tab-eye {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  display: block;
}
.process-tab-btn--active {
  color: var(--mf-text-link, #1677FF);
  font-weight: 400;
}
.process-tab-btn:hover:not(:disabled) .process-tab-chip {
  background: #E6F4FF;
}
.process-tab-btn:hover:not(:disabled) {
  color: var(--mf-text-link, #1677FF);
}
.process-tab-btn:disabled {
  color: var(--mf-text-disabled, #BBB);
  cursor: not-allowed;
  pointer-events: none;
}
</style>
