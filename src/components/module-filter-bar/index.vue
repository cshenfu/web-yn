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
        <span class="mf-back__text">返回</span>
      </span>
    </button>

    <div class="mf-mobile-tools">
      <span class="mf-module">{{ moduleName }}</span>
      <button type="button" class="mf-tool" @click="sheetOpen = !sheetOpen">筛选</button>
      <button type="button" class="mf-tool" @click="$emit('exit-fullscreen')">退出全屏</button>
    </div>

    <div class="mf-controls" :class="{ 'is-open': sheetOpen }">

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
      :before-active="beforeCloudActive"
      :after-active="afterCloudActive"
      :split-active="splitCompareActive"
      :before-disabled="beforeCloudDisabled"
      :after-disabled="afterCloudDisabled"
      :split-disabled="splitCompareDisabled"
      @change="$emit('processViewChange', $event)"
    />

    <!-- 钢筋层切换：仅「风机基础 + 钢筋质量指标存在」时显示 -->
    <div
      v-if="rebarLayerVisible"
      class="mf-rebar-layer"
      role="group"
      aria-label="钢筋层"
    >
      <button
        v-for="opt in REBAR_LAYER_OPTIONS"
        :key="opt.value"
        type="button"
        class="mf-rebar-layer__btn"
        :class="{ 'is-active': rebarLayerValue === opt.value }"
        :disabled="rebarLayerDisabled"
        @click="onRebarLayerSelect(opt.value)"
      >{{ opt.label }}</button>
    </div>
    </div>
    <div v-if="sheetOpen" class="mf-sheet-mask" @click="closeSheet"></div>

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
  beforeCloudActive: { type: Boolean, default: false },
  afterCloudActive: { type: Boolean, default: false },
  beforeCloudDisabled: { type: Boolean, default: true },
  afterCloudDisabled: { type: Boolean, default: true },
  rebarLayerVisible: { type: Boolean, default: false },
  rebarLayerValue: { type: String, default: 'top' },
  rebarLayerDisabled: { type: Boolean, default: false },
  splitCompareActive: { type: Boolean, default: false },
  splitCompareDisabled: { type: Boolean, default: true },
  moduleName: { type: String, default: '' },
})

const emit = defineEmits([
  'back',
  'update:entityValue',
  'update:processValue',
  'update:indicatorValue',
  'processViewChange',
  'update:rebarLayerValue',
  'exit-fullscreen',
])

const REBAR_LAYER_OPTIONS = [
  { label: '上部', value: 'top' },
  { label: '下部', value: 'bottom' },
  { label: '全部', value: 'all' },
]

const rootRef = ref(null)
const sheetOpen = ref(false)
const openMap = reactive({ entity: false, process: false, indicator: false })

const closeAll = () => {
  openMap.entity = false
  openMap.process = false
  openMap.indicator = false
}

/**
 * 关闭筛选弹层，并收起已经打开的下拉。
 *
 * @returns {void}
 */
const closeSheet = () => {
  sheetOpen.value = false
  closeAll()
}

const toggle = (key) => {
  if (key === 'process' && props.processDisabled) return
  if (key === 'indicator' && props.indicatorDisabled) return
  openMap[key] = !openMap[key]
}

const onEntitySelect = (value) => {
  openMap.entity = false
  emit('update:entityValue', value)
}
const onProcessSelect = (value) => {
  openMap.process = false
  emit('update:processValue', value)
}
const onIndicatorSelect = (value) => {
  openMap.indicator = false
  emit('update:indicatorValue', value)
}
const onRebarLayerSelect = (value) => {
  if (props.rebarLayerDisabled) return
  if (value === props.rebarLayerValue) return
  emit('update:rebarLayerValue', value)
}

const onDocMouseDown = (event) => {
  if (!rootRef.value?.contains(event.target)) closeAll()
}

onMounted(() => document.addEventListener('mousedown', onDocMouseDown))
onUnmounted(() => document.removeEventListener('mousedown', onDocMouseDown))
</script>

<style scoped>
.mf-bar {
  --mf-control-height: 40px;
  --mf-font: 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif;
  --mf-text: #081422;
  --mf-text-link: #1677FF;
  position: absolute;
  top: calc(var(--vis-header-height, 56px) + var(--vis-toolbar-offset, 12px));
  left: 12px;
  z-index: 2500;
  display: flex;
  align-items: center;
  height: var(--mf-control-height);
  gap: 8px;
  font-family: var(--mf-font);
  font-size: 14px;
  line-height: 14px;
}
.mf-back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: var(--mf-control-height);
  padding: 0 8px;
  border: none;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.65);
  backdrop-filter: blur(13.591px);
  color: var(--mf-text);
  font-family: inherit;
  font-size: 14px;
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
}
.mf-back__mark svg {
  display: block;
  width: 14px;
  height: 14px;
  transform: translateY(1px);
}
.mf-back__text { display: flex; align-items: center; height: 14px; line-height: 14px; }

.mf-rebar-layer {
  display: flex;
  align-items: center;
  gap: 2px;
  height: var(--mf-control-height);
  padding: 3px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.65);
  backdrop-filter: blur(13.591px);
  box-sizing: border-box;
  flex-shrink: 0;
}
.mf-rebar-layer__btn {
  min-width: 52px;
  height: 100%;
  padding: 0 10px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--mf-text);
  font-family: inherit;
  font-size: 14px;
  cursor: pointer;
  transition: background 0.18s, color 0.18s;
}
.mf-rebar-layer__btn:hover {
  background: rgba(22, 119, 255, 0.10);
  color: var(--mf-text-link);
}
.mf-rebar-layer__btn.is-active {
  background: rgba(22, 119, 255, 0.18);
  color: var(--mf-text-link);
  font-weight: 600;
}
.mf-rebar-layer__btn:disabled {
  color: var(--mf-text-disabled, #BBB);
  cursor: not-allowed;
  pointer-events: none;
}

.mf-controls {
  display: contents;
}

.mf-mobile-tools,
.mf-sheet-mask {
  display: none;
}

@media (max-width: 768px), (max-height: 500px) {
  .mf-bar {
    top: 10px;
    right: 10px;
    left: 10px;
    height: 40px;
  }

  .mf-mobile-tools {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  .mf-module {
    min-width: 0;
    overflow: hidden;
    color: #081422;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .mf-tool {
    height: 36px;
    padding: 0 12px;
    border: 0;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.82);
    color: #081422;
    font-size: 13px;
  }

  .mf-controls {
    display: none;
  }

  .mf-controls.is-open {
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 2600;
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-height: 70%;
    padding: 16px 16px 20px;
    overflow: auto;
    border-radius: 16px 16px 0 0;
    background: #fff;
  }

  .mf-controls.is-open :deep(.mf-select),
  .mf-controls.is-open :deep(.process-tab-group) {
    width: 100%;
  }

  .mf-sheet-mask {
    position: fixed;
    inset: 0;
    z-index: 2550;
    display: block;
    background: rgba(8, 20, 34, 0.45);
  }
}
</style>