<template>
  <div v-if="visible && items.length" class="ilg" :class="{ 'ilg--collapsed': collapsed }">
    <button
      type="button"
      class="ilg__header"
      :title="collapsed ? '展开图例' : '收起图例'"
      @click="collapsed = !collapsed"
    >
      <span class="ilg__caret" aria-hidden="true" />
      <span class="ilg__title">{{ title }}</span>
      <svg class="ilg__toggle" viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="M3 4.5L6 7.5L9 4.5"
          fill="none"
          stroke="currentColor"
          stroke-width="1.3"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </button>

    <ul v-show="!collapsed" class="ilg__list">
      <li v-for="item in items" :key="item.label" class="ilg__item">
        <span class="ilg__swatch" aria-hidden="true">
          <span
            class="ilg__mark"
            :class="`ilg__mark--${item.type || 'line'}`"
            :style="{ '--ilg-color': item.color }"
          />
        </span>
        <span class="ilg__label" :title="item.label">{{ item.label }}</span>
      </li>
    </ul>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'

const props = defineProps({
  visible: { type: Boolean, default: false },
  title:   { type: String,  default: '图例' },
  /** 图例项：{ label, color, type }，type 取 'line' | 'area' | 'point'，默认 'line' */
  items:   { type: Array,   default: () => [] },
})

const collapsed = ref(false)

watch(() => props.title, () => { collapsed.value = false })
</script>

<style scoped>
.ilg {
  position: absolute;
  right: 16px;
  bottom: 16px;
  z-index: 100;
  min-width: 156px;
  max-width: 240px;
  box-sizing: border-box;
  overflow: hidden;
  background: linear-gradient(
    174.54deg,
    rgba(204, 224, 248, 0.9) 0.23%,
    rgba(242, 249, 255, 0.9) 120.71%
  );
  border: 1px solid rgba(255, 255, 255, 0.6);
  border-radius: 6px;
  box-shadow: 0 4px 16px rgba(9, 75, 136, 0.12);
  backdrop-filter: blur(2px);
  font-family: 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif;
}

/* ---------- 标题栏 ---------- */
.ilg__header {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 32px;
  padding: 0 10px 0 12px;
  box-sizing: border-box;
  border: none;
  background: linear-gradient(270deg, rgba(9, 86, 248, 0) 0%, rgba(9, 86, 248, 0.15) 100%);
  color: #00173A;
  cursor: pointer;
  text-align: left;
}
.ilg__header::after {
  content: '';
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 1px;
  background: rgba(95, 151, 219, 0.25);
}
.ilg--collapsed .ilg__header::after { display: none; }
.ilg__caret {
  flex-shrink: 0;
  width: 6px;
  height: 10px;
  background: linear-gradient(90deg, rgba(0, 85, 252, 0) 0%, #0055FC 100%);
  clip-path: polygon(0 0, 100% 50%, 0 100%);
}
.ilg__title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ilg__toggle {
  flex-shrink: 0;
  width: 12px;
  height: 12px;
  color: #415B73;
  transition: transform 0.2s, color 0.15s;
}
.ilg__header:hover .ilg__toggle { color: #1677FF; }
.ilg--collapsed .ilg__toggle { transform: rotate(180deg); }

/* ---------- 图例项 ---------- */
.ilg__list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 8px 12px 10px;
  list-style: none;
}
.ilg__item {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 22px;
}
.ilg__swatch {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 14px;
}
.ilg__label {
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  line-height: 20px;
  color: #415B73;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ilg__mark { display: block; }
.ilg__mark--line {
  width: 24px;
  height: 4px;
  border-radius: 2px;
  background: var(--ilg-color);
  box-shadow: 0 0 4px color-mix(in srgb, var(--ilg-color) 55%, transparent);
}
.ilg__mark--area {
  width: 20px;
  height: 12px;
  box-sizing: border-box;
  border: 1.5px solid var(--ilg-color);
  border-radius: 2px;
  background: color-mix(in srgb, var(--ilg-color) 50%, transparent);
}
.ilg__mark--point {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: radial-gradient(
    circle at 35% 35%,
    #fff 0%,
    var(--ilg-color) 45%,
    color-mix(in srgb, var(--ilg-color) 70%, #000) 100%
  );
  box-shadow: 0 0 4px color-mix(in srgb, var(--ilg-color) 55%, transparent);
}

@media (max-width: 768px), (max-height: 500px) {
  .ilg {
    top: 56px;
    right: 12px;
    bottom: auto;
    max-width: 160px;
  }
}
</style>
