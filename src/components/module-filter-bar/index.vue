<template>
  <div ref="rootRef" class="mf-bar">
    <button type="button" class="mf-back" @click="$emit('back')">
      <span class="mf-back__chip">
        <span class="mf-back__mark" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="14" height="14">
            <path
              d="M10.4 3.2 5.6 8l4.8 4.8"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </span>
        <span class="mf-back__text">返回项目</span>
      </span>
    </button>

    <FilterSelect
      :model-value="entityValue"
      :options="entityOptions"
      :placeholder="entityPlaceholder"
      :title="entityTitle"
      :searchable="true"
      :open="openMap.entity"
      @toggle="toggle('entity')"
      @update:model-value="onEntitySelect"
    />
    <FilterSelect
      :model-value="processValue"
      :options="processOptions"
      placeholder="请选择施工工序"
      title="施工工序"
      :disabled="processDisabled"
      :open="openMap.process"
      @toggle="toggle('process')"
      @update:model-value="onProcessSelect"
    />
    <FilterSelect
      :model-value="indicatorValue"
      :options="indicatorOptions"
      placeholder="请选择对比指标"
      title="对比指标"
      :disabled="indicatorDisabled"
      :open="openMap.indicator"
      @toggle="toggle('indicator')"
      @update:model-value="onIndicatorSelect"
    />

    <ProcessViewTabs
      :mode="processViewMode"
      :previous-disabled="previousDisabled"
      @change="$emit('processViewChange', $event)"
    />
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, reactive, ref } from 'vue'
import ProcessViewTabs from '@/components/process-view-tabs/index.vue'
import FilterSelect from './FilterSelect.vue'

const props = defineProps({
  entityTitle: { type: String, default: '路段名称' },
  entityPlaceholder: { type: String, default: '请选择' },
  entityValue: { type: [String, Number], default: null },
  entityOptions: { type: Array, default: () => [] },
  processValue: { type: [String, Number], default: null },
  processOptions: { type: Array, default: () => [] },
  processDisabled: { type: Boolean, default: false },
  indicatorValue: { type: [String, Number], default: null },
  indicatorOptions: { type: Array, default: () => [] },
  indicatorDisabled: { type: Boolean, default: false },
  processViewMode: { type: String, default: 'current' },
  previousDisabled: { type: Boolean, default: true },
})

const emit = defineEmits([
  'back',
  'update:entityValue',
  'update:processValue',
  'update:indicatorValue',
  'processViewChange',
])

const rootRef = ref(null)
const openMap = reactive({ entity: false, process: false, indicator: false })

/**
 * 收起全部下拉。
 *
 * @returns {void}
 */
const closeAll = () => {
  openMap.entity = false
  openMap.process = false
  openMap.indicator = false
}

/**
 * 切换指定下拉的展开态，允许三列同时展开。
 *
 * @param {'entity'|'process'|'indicator'} key - 下拉键
 * @returns {void}
 */
const toggle = (key) => {
  if (key === 'process' && props.processDisabled) return
  if (key === 'indicator' && props.indicatorDisabled) return
  openMap[key] = !openMap[key]
}

/**
 * 选中实体后关闭该列并通知父组件。
 *
 * @param {string|number} value - 实体值
 * @returns {void}
 */
const onEntitySelect = (value) => {
  openMap.entity = false
  emit('update:entityValue', value)
}

/**
 * 选中工序后关闭该列并通知父组件。
 *
 * @param {string|number} value - 工序值
 * @returns {void}
 */
const onProcessSelect = (value) => {
  openMap.process = false
  emit('update:processValue', value)
}

/**
 * 选中指标后关闭该列并通知父组件。
 *
 * @param {string|number} value - 指标值
 * @returns {void}
 */
const onIndicatorSelect = (value) => {
  openMap.indicator = false
  emit('update:indicatorValue', value)
}

/**
 * 点击筛选条外部时收起全部下拉。
 *
 * @param {MouseEvent} event - 鼠标事件
 * @returns {void}
 */
const onDocMouseDown = (event) => {
  if (!rootRef.value?.contains(event.target)) closeAll()
}

onMounted(() => {
  document.addEventListener('mousedown', onDocMouseDown)
})

onUnmounted(() => {
  document.removeEventListener('mousedown', onDocMouseDown)
})
</script>

<style scoped>
.mf-bar {
  --mf-control-height: 40px;
  --mf-font: 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif;
  --mf-text: #081422;
  --mf-text-link: #1677FF;
  --mf-text-muted: #80868D;
  --mf-text-disabled: #BBB;
  position: absolute;
  top: calc(var(--vis-header-height, 56px) + 23px);
  left: 12px;
  z-index: 2500;
  display: flex;
  align-items: center;
  height: var(--mf-control-height);
  gap: 8px;
  font-family: var(--mf-font);
  font-size: 14px;
  font-weight: 400;
  line-height: 14px;
}
.mf-back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: auto;
  height: var(--mf-control-height);
  padding: 0 8px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.65);
  backdrop-filter: blur(13.591px);
  -webkit-backdrop-filter: blur(13.591px);
  color: var(--mf-text);
  font-family: inherit;
  font-size: 14px;
  font-weight: 400;
  line-height: 16px;
  cursor: pointer;
  flex-shrink: 0;
  box-sizing: border-box;
}
.mf-back:hover { color: var(--mf-text-link); }
.mf-back__chip {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 24px;
  padding: 2px 6px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.4);
  box-sizing: border-box;
  white-space: nowrap;
}
.mf-back__mark {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  color: var(--mf-text-link);
  flex-shrink: 0;
  line-height: 0;
}
.mf-back__mark svg {
  display: block;
  width: 14px;
  height: 14px;
  transform: translateY(1px);
}
.mf-back__text {
  display: flex;
  align-items: center;
  height: 14px;
  line-height: 14px;
}
</style>
