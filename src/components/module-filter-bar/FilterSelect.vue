<template>
  <div
    class="mf-select"
    :class="{ 'mf-select--open': open, 'mf-select--disabled': disabled }"
  >
    <button
      type="button"
      class="mf-select__trigger"
      :disabled="disabled"
      @click="$emit('toggle')"
    >
      <span
        class="mf-select__chip"
        :class="{ 'is-placeholder': !displayLabel }"
      >
        <span class="mf-select__value">{{ displayLabel || placeholder }}</span>
      </span>
      <svg
        v-if="searchable"
        class="mf-select__search"
        viewBox="0 0 16 16"
        aria-hidden="true"
      >
        <circle
          cx="7"
          cy="7"
          r="5"
          fill="none"
          stroke="currentColor"
          stroke-width="1.4"
        />
        <path
          d="M11 11 L14 14"
          fill="none"
          stroke="currentColor"
          stroke-width="1.4"
          stroke-linecap="round"
        />
      </svg>
      <svg class="mf-select__caret" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M2.5 4.5 L6 8 L9.5 4.5"
          fill="none"
          stroke="currentColor"
          stroke-width="1.4"
          stroke-linecap="round"
        />
      </svg>
    </button>

    <div v-if="open && !disabled" class="mf-select__panel">
      <div v-if="title" class="mf-select__title">{{ title }}</div>
      <div v-if="searchable" class="mf-select__search-wrap">
        <input
          v-model="query"
          class="mf-select__search-input"
          type="text"
          placeholder="搜索"
          @mousedown.stop
        >
      </div>
      <div class="mf-select__list">
        <button
          v-for="item in filteredOptions"
          :key="String(item.value)"
          type="button"
          class="mf-select__option"
          :class="{ 'is-active': isActive(item.value) }"
          @click="onSelect(item.value)"
        >
          <span class="mf-select__option-label">{{ item.label }}</span>
          <svg
            v-if="isActive(item.value)"
            class="mf-select__check"
            viewBox="0 0 16 16"
            aria-hidden="true"
          >
            <path
              fill="currentColor"
              d="M6.43 12.24 2.2 8.01l1.41-1.41 2.82 2.82 6.01-6.01 1.41 1.41z"
            />
          </svg>
        </button>
        <div v-if="!filteredOptions.length" class="mf-select__empty">暂无数据</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  modelValue: { type: [String, Number], default: null },
  options: { type: Array, default: () => [] },
  placeholder: { type: String, default: '请选择' },
  title: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
  searchable: { type: Boolean, default: false },
  open: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue', 'toggle'])

const query = ref('')

const displayLabel = computed(() => {
  const found = props.options.find((item) => isActive(item.value))
  return found?.label || ''
})

const filteredOptions = computed(() => {
  const keyword = query.value.trim().toLowerCase()
  if (!keyword) return props.options
  return props.options.filter((item) => {
    const label = String(item.label ?? '').toLowerCase()
    const value = String(item.value ?? '').toLowerCase()
    return label.includes(keyword) || value.includes(keyword)
  })
})

watch(() => props.open, (open) => {
  if (!open) query.value = ''
})

/**
 * 判断选项是否为当前选中值。
 *
 * @param {*} value - 选项值
 * @returns {boolean} 选中时为 true
 */
const isActive = (value) => String(value) === String(props.modelValue ?? '')

/**
 * 选中一项并回写到父组件。
 *
 * @param {*} value - 选项值
 * @returns {void}
 */
const onSelect = (value) => {
  emit('update:modelValue', value)
}
</script>

<style scoped>
.mf-select {
  position: relative;
  min-width: 160px;
  height: var(--mf-control-height, 40px);
  flex-shrink: 0;
}
.mf-select__trigger {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  height: var(--mf-control-height, 40px);
  padding: 0 8px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.65);
  backdrop-filter: blur(13.591px);
  -webkit-backdrop-filter: blur(13.591px);
  color: var(--mf-text-muted, #80868D);
  font-family: var(--mf-font, 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif);
  font-size: 14px;
  font-weight: 400;
  line-height: 16px;
  cursor: pointer;
  box-sizing: border-box;
}
.mf-select--disabled .mf-select__trigger {
  cursor: not-allowed;
  background: rgba(255, 255, 255, 0.4);
}
.mf-select__chip {
  display: flex;
  align-items: center;
  min-width: 0;
  flex: 1;
  box-sizing: border-box;
  height: 24px;
  padding: 2px 6px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.4);
  color: var(--mf-text-link, #1677FF);
  white-space: nowrap;
}
.mf-select__chip.is-placeholder { color: var(--mf-text-muted, #80868D); }
.mf-select--disabled .mf-select__chip { color: var(--mf-text-disabled, #BBB); }
.mf-select__value {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: left;
  font-size: 14px;
  line-height: 16px;
}
.mf-select__search {
  width: 16px;
  height: 16px;
  color: var(--mf-text-muted, #80868D);
  flex-shrink: 0;
}
.mf-select__caret {
  width: 12px;
  height: 12px;
  color: var(--mf-text-muted, #80868D);
  flex-shrink: 0;
}
.mf-select--open .mf-select__caret { transform: rotate(180deg); }
.mf-select__panel {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  min-width: 100%;
  max-height: 372px;
  padding: 8px;
  gap: 4px;
  background: rgba(255, 255, 255, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 6px;
  backdrop-filter: blur(3.5px);
  -webkit-backdrop-filter: blur(3.5px);
  z-index: 3100;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  overflow: hidden;
}
.mf-select__title {
  padding: 0 12px;
  font-family: var(--mf-font, 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif);
  font-size: 14px;
  font-weight: 400;
  line-height: 22px;
  color: var(--mf-text, #081422);
  flex-shrink: 0;
}
.mf-select__search-wrap {
  padding: 0;
  flex-shrink: 0;
}
.mf-select__search-input {
  width: 100%;
  height: 28px;
  padding: 0 8px;
  border: 1px solid rgba(255, 255, 255, 0.5);
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.45);
  font-family: var(--mf-font, 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif);
  font-size: 14px;
  font-weight: 400;
  line-height: 22px;
  color: var(--mf-text, #081422);
  box-sizing: border-box;
  outline: none;
}
.mf-select__list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  overflow-y: auto;
  padding: 0;
}
.mf-select__option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
  width: 100%;
  height: 32px;
  padding: 8px 12px;
  gap: 8px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: #39434E;
  font-family: var(--mf-font, 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif);
  font-size: 14px;
  font-weight: 400;
  line-height: 22px;
  text-align: left;
  cursor: pointer;
  flex-shrink: 0;
}
.mf-select__option-label {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mf-select__check {
  width: 16px;
  height: 16px;
  flex: none;
  color: #1677FF;
  display: block;
}
.mf-select__option:hover { background: rgba(255, 255, 255, 0.45); }
.mf-select__option.is-active,
.mf-select__option.is-active:hover {
  background: #E6F4FF;
  color: var(--mf-text-link, #1677FF);
}
.mf-select__empty {
  padding: 8px 12px;
  font-family: var(--mf-font, 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif);
  font-size: 14px;
  font-weight: 400;
  line-height: 22px;
  color: var(--mf-text-muted, #80868D);
  text-align: center;
}
</style>
