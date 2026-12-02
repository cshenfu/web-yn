<script setup>
import { computed, nextTick, ref, toRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import LayerFeatureCard from './LayerFeatureCard.vue'
import {
  DESIGN_STYLE,
  FAN_STATUS_ICONS,
  SOURCE_DEFS,
  STATUS_DEFS,
  STATUS_KEYS,
  buildLayerCompareQuery,
  canOpenLayerCompare,
} from './layerConfig'
import { useLayerControl } from './useLayerControl'

defineOptions({ name: 'LayerControlPanel' })

const props = defineProps({
  projectId: { type: String, default: '' },
  /** 面板是否激活；为 false 时地图图层隐藏但保留已加载数据 */
  active: { type: Boolean, default: true },
  /**
   * 地图适配器：{ getViewer(): Viewer, focusProject?(project),
   * focusLine?({positions}), focusPoint?({lng, lat}) }
   */
  map: { type: Object, required: true },
  /** 是否在标题栏显示「进度汇总」开关，开关状态通过 v-model:summary-open 双向绑定 */
  summaryToggle: { type: Boolean, default: false },
  /** 是否显示面板；为 false 时只在地图上绘制图层与要素信息卡 */
  showPanel: { type: Boolean, default: true },
})

const summaryOpen = defineModel('summaryOpen', { type: Boolean, default: false })

const GROUP_ICONS = {
  area: '<path d="M4 5h16v14H4z" stroke-dasharray="3 2"/><path d="M8 9h8v6H8z"/>',
  turbine: '<circle cx="12" cy="9" r="1.6"/><path d="M12 9V3M12 9l5 3.5M12 9l-5 3.5M12 11v10"/>',
  hoist: '<path d="M3 17h18M5 17V9h14v8M9 9V5h6v4"/>',
  substation: '<path d="m13 2-7 11h6l-1 9 7-11h-6z"/>',
  road: '<path d="M7 21 10 3M17 21 14 3M12 6v2M12 11v2M12 16v2"/>',
}

const collapsed = ref(false)
const treeRef = ref(null)
const route = useRoute()
const router = useRouter()

const {
  loading,
  buildLoading,
  groups,
  sources,
  statusOff,
  statusCounts,
  keyword,
  selectedId,
  selectedItem,
  project,
  visibleGroupCount,
  card,
  select,
  locate,
  toggleGroupVisible,
  toggleGroupOpen,
  collapseAllGroups,
  toggleStatus,
  resetFilters,
  applySnapshot,
} = useLayerControl({
  projectId: toRef(props, 'projectId'),
  active: toRef(props, 'active'),
  map: props.map,
})

const isEmpty = computed(() => !loading.value && !groups.value.length)

defineExpose({ applySnapshot })

/**
 * 要素状态色；场区等无状态要素用设计数据色。
 *
 * @param {object} item - LayerItem
 * @returns {string} CSS 颜色
 */
function itemColor(item) {
  return item.status ? STATUS_DEFS[item.status].color : DESIGN_STYLE.color
}

/**
 * 进度文本：有百分比显示百分比，否则显示状态名。
 *
 * @param {object} item - LayerItem
 * @returns {string} 进度文本
 */
function progressText(item) {
  if (item.progress != null) return `${item.progress}%`
  return item.status ? STATUS_DEFS[item.status].label : ''
}

/**
 * 子项悬停提示。
 *
 * @param {object} item - LayerItem
 * @returns {string} 提示文本
 */
function itemTitle(item) {
  const status = item.status ? STATUS_DEFS[item.status].label : '设计范围'
  if (item.groupKey !== 'road' || !item.buildLoaded || item.build.length) return status
  return `${status}（暂无施工中心线）`
}

/**
 * 点击子项：选中并飞到该要素；再次点击已选中项取消选中。
 *
 * @param {object} item - LayerItem
 * @returns {void}
 */
function onItemClick(item) {
  if (selectedId.value === item.id) select(null)
  else select(item.id, { fly: true })
}

/**
 * 从图层气泡跳转对应模块的点云指标对比页。
 *
 * @param {object} item - LayerItem
 * @returns {void}
 */
function openCompare(item) {
  if (!canOpenLayerCompare(item)) return
  router.push({
    path: '/potree',
    query: buildLayerCompareQuery(item, project.value, {
      projectId: props.projectId,
      projectName: route.query.projectName,
      from: route.query.from,
    }),
  })
}

/**
 * 透明度滑块输入。
 *
 * @param {string} key - 数据源 key
 * @param {Event} event - input 事件
 * @returns {void}
 */
function onOpacityInput(key, event) {
  sources[key].opacity = Number(event.target.value) / 100
}

/**
 * 选中项（含地图点选）滚动到列表可视区。
 *
 * @returns {Promise<void>}
 */
async function scrollSelectedIntoView() {
  await nextTick()
  treeRef.value?.querySelector('.item.is-selected')?.scrollIntoView({ block: 'nearest' })
}

watch(selectedId, (id) => { if (id) scrollSelectedIntoView() })
</script>

<template>
  <aside v-if="showPanel" :class="['layer-panel', { 'is-collapsed': collapsed }]">
    <header class="lp-head">
      <div class="lp-head-icon">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="2" stroke-linejoin="round">
          <path d="M12 3 2 8l10 5 10-5-10-5Z" /><path d="m2 16 10 5 10-5" />
          <path d="m2 12 10 5 10-5" />
        </svg>
      </div>
      <div class="lp-head-title"><b>图层</b><span>LAYERS</span></div>
      <div class="lp-head-actions">
        <button
          v-if="summaryToggle"
          type="button"
          :class="['icon-btn', 'icon-btn--summary', { 'is-active': summaryOpen }]"
          :title="summaryOpen ? '关闭进度汇总' : '进度汇总'"
          :aria-pressed="summaryOpen"
          @click="summaryOpen = !summaryOpen"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 20h16" /><path d="M7 16v-5" /><path d="M12 16V7" /><path d="M17 16v-8" />
          </svg>
        </button>
        <button type="button" class="icon-btn icon-btn--fold" title="全部折叠"
          @click="collapseAllGroups">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            stroke-width="2" stroke-linecap="round">
            <path d="m7 15 5-5 5 5" /><path d="m7 20 5-5 5 5" opacity=".5" />
          </svg>
        </button>
        <button type="button" class="icon-btn" :title="collapsed ? '展开面板' : '收起面板'"
          @click="collapsed = !collapsed">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            stroke-width="2" stroke-linecap="round" :class="{ 'is-flipped': collapsed }">
            <path d="M15 6 9 12l6 6" />
          </svg>
        </button>
      </div>
    </header>

    <template v-if="!collapsed">
      <div class="lp-section-title">数据源 <em>可叠加对比</em></div>
      <div class="source-grid">
        <div
          v-for="def in SOURCE_DEFS"
          :key="def.key"
          :class="['source-card', { 'is-on': sources[def.key].on }]"
          @click="sources[def.key].on = !sources[def.key].on"
        >
          <div class="source-top">
            <span class="source-name">{{ def.label }}</span>
            <span class="switch"></span>
          </div>
          <svg class="source-swatch" viewBox="0 0 100 14" preserveAspectRatio="none">
            <defs>
              <linearGradient id="lp-build-grad" x1="0" x2="1">
                <stop offset="0" :stop-color="STATUS_DEFS.done.color" />
                <stop offset=".55" :stop-color="STATUS_DEFS.doing.color" />
                <stop offset="1" :stop-color="STATUS_DEFS.pending.color" />
              </linearGradient>
            </defs>
            <path v-if="def.key === 'design'" d="M2 10 Q 25 2 50 7 T 98 4" fill="none"
              :stroke="DESIGN_STYLE.color" stroke-width="2" stroke-dasharray="6 4" />
            <path v-else d="M2 10 Q 25 2 50 7 T 98 4" fill="none" stroke="url(#lp-build-grad)"
              stroke-width="4" stroke-linecap="round" />
          </svg>
          <label class="opacity-row" title="透明度" @click.stop>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              stroke-width="2">
              <circle cx="12" cy="12" r="9" /><path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" />
            </svg>
            <input
              type="range" min="0" max="100"
              :value="Math.round(sources[def.key].opacity * 100)"
              @input="onOpacityInput(def.key, $event)"
            />
            <output>{{ Math.round(sources[def.key].opacity * 100) }}%</output>
          </label>
        </div>
      </div>

      <div class="lp-search">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="2" stroke-linecap="round">
          <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
        </svg>
        <input v-model="keyword" placeholder="搜索图层 / 编号，如 X07" />
      </div>

      <div class="lp-section-title">
        要素图层
        <em v-if="buildLoading" class="is-loading">施工线加载中…</em>
        <em v-else>{{ visibleGroupCount }}/{{ groups.length }} 可见</em>
      </div>

      <div ref="treeRef" class="lp-tree">
        <div v-if="loading" class="lp-empty">图层加载中…</div>
        <div v-else-if="isEmpty" class="lp-empty">暂无图层数据</div>
        <div
          v-for="group in groups"
          :key="group.key"
          :class="['group', { 'is-open': group.open, 'is-hidden': !group.visible }]"
        >
          <div class="group-row" @click="toggleGroupOpen(group.key)">
            <svg class="chevron" width="13" height="13" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <path d="m9 6 6 6-6 6" />
            </svg>
            <span class="group-icon">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
                v-html="GROUP_ICONS[group.key]" />
            </span>
            <span class="group-name">{{ group.label }}</span>
            <span class="group-count">{{ group.total }}</span>
            <button type="button" :class="['eye', { 'is-off': !group.visible }]"
              :title="group.visible ? '隐藏' : '显示'" @click.stop="toggleGroupVisible(group.key)">
              <svg v-if="group.visible" width="14" height="14" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.8" />
                <path d="M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7c1.8 0 3.3-.5 4.6-1.2" />
              </svg>
            </button>
          </div>

          <div v-if="group.open" class="items">
            <div v-if="!group.items.length" class="items-empty">无匹配要素</div>
            <div
              v-for="item in group.items"
              :key="item.id"
              :class="['item', { 'is-selected': item.id === selectedId }]"
              :title="itemTitle(item)"
              @click="onItemClick(item)"
            >
              <img
                v-if="group.swatch === 'point'"
                class="item-fan"
                :src="FAN_STATUS_ICONS[item.status || 'pending']"
                alt=""
              />
              <svg v-else class="item-swatch" width="30" height="14" viewBox="0 0 30 14">
                <path v-if="group.swatch === 'line'" d="M2 11 Q 9 2 15 7 T 28 3" fill="none"
                  :stroke="item.id === selectedId ? '#fff' : itemColor(item)" stroke-width="3"
                  stroke-linecap="round"
                  :stroke-dasharray="item.buildLoaded && !item.build.length ? '3 3' : null" />
                <rect v-else x="8" y="1.5" width="14" height="11" rx="2.5"
                  :fill="item.id === selectedId ? 'rgba(255,255,255,.5)' : itemColor(item)"
                  fill-opacity=".45" :stroke="item.id === selectedId ? '#fff' : itemColor(item)"
                  stroke-width="1.5" :stroke-dasharray="group.swatch === 'area' ? '3 2' : null" />
              </svg>
              <span class="item-name">{{ item.name }}</span>
              <span v-if="item.status" class="progress">
                <span class="progress-bar">
                  <i :style="{ width: `${item.progress ?? 0}%`, background: itemColor(item) }"></i>
                </span>
                <span class="progress-val">{{ progressText(item) }}</span>
              </span>
              <span v-else class="progress"></span>
              <button type="button" class="locate" title="定位" @click.stop="locate(item)">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  stroke-width="2" stroke-linecap="round">
                  <circle cx="12" cy="12" r="3" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      <footer class="lp-foot">
        <div class="lp-foot-title">
          <span>施工状态（点击筛选）</span>
          <a @click="resetFilters">重置</a>
        </div>
        <div class="legend">
          <div
            v-for="key in STATUS_KEYS"
            :key="key"
            :class="['legend-chip', { 'is-off': statusOff.has(key) }]"
            @click="toggleStatus(key)"
          >
            <span class="legend-chip-top">
              <i :style="{ background: STATUS_DEFS[key].color }"></i>{{ STATUS_DEFS[key].label }}
            </span>
            <b :style="{ color: STATUS_DEFS[key].textColor }">{{ statusCounts[key] }}</b>
          </div>
        </div>
        <div class="source-legend">
          <span>
            <svg width="22" height="6"><path d="M1 3h20" :stroke="DESIGN_STYLE.color" stroke-width="2"
              stroke-dasharray="4 3" /></svg>设计数据
          </span>
          <span>
            <svg width="22" height="6"><path d="M2 3h18" :stroke="STATUS_DEFS.doing.color"
              stroke-width="4" stroke-linecap="round" /></svg>施工数据
          </span>
        </div>
      </footer>
    </template>
  </aside>

  <LayerFeatureCard
    :item="selectedItem"
    :visible="card.visible && active"
    :x="card.x"
    :y="card.y"
    @compare="openCompare"
  />
</template>

<style scoped>
.layer-panel {
  --lp-font: 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif;
  --lp-text-1: #081422;
  --lp-text-2: #2E3844;
  --lp-text-3: #4A5563;
  --lp-text-4: #8592A3;
  --lp-brand: #1169F5;
  --lp-brand-2: #4F7BFF;
  --lp-brand-grad: linear-gradient(180deg, #5aa4ff 0%, #2f78f2 100%);
  --lp-divider: rgba(0, 82, 217, 0.14);
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 272px;
  overflow: hidden;
  color: var(--lp-text-1);
  font-family: var(--lp-font);
  background: linear-gradient(180deg, rgba(225, 239, 255, 0.86) 0%, rgba(159, 202, 253, 0.93) 100%);
  border: 1px solid rgba(70, 140, 230, 0.28);
  border-radius: 18px;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.55),
    inset 0 0 0 1px rgba(255, 255, 255, 0.25),
    0 12px 32px rgba(18, 70, 150, 0.22);
  backdrop-filter: blur(6px);
  pointer-events: auto;
  transition: width 0.25s ease;
}

.layer-panel *,
.layer-panel *::before,
.layer-panel *::after {
  box-sizing: border-box;
}

.layer-panel.is-collapsed {
  width: 52px;
  height: 52px;
}

/* 标题栏 */
.lp-head {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  height: 50px;
  padding: 0 10px 0 16px;
  border-bottom: 1px solid var(--lp-divider);
}

.lp-head::after {
  content: '';
  position: absolute;
  left: 16px;
  bottom: -1px;
  width: 40px;
  height: 2px;
  border-radius: 2px;
  background: var(--lp-brand-grad);
}

.is-collapsed .lp-head {
  justify-content: center;
  padding: 0;
  border-bottom: none;
}

.is-collapsed .lp-head::after,
.is-collapsed .lp-head-icon,
.is-collapsed .lp-head-title,
.is-collapsed .icon-btn--fold,
.is-collapsed .icon-btn--summary {
  display: none;
}

.lp-head-icon {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: var(--lp-brand-grad);
  box-shadow: inset 0 1px 0 rgba(150, 205, 252, 0.6), 0 4px 10px rgba(47, 120, 242, 0.35);
  color: #fff;
}

.lp-head-title {
  display: flex;
  flex: 1;
  align-items: baseline;
  gap: 6px;
}

.lp-head-title b {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.5px;
}

.lp-head-title span {
  color: var(--lp-text-4);
  font-size: 11px;
  letter-spacing: 1px;
}

.lp-head-actions {
  display: flex;
  gap: 2px;
}

.icon-btn {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--lp-text-3);
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}

.icon-btn:hover {
  background: rgba(255, 255, 255, 0.55);
  color: var(--lp-brand);
}

.icon-btn.is-active {
  background: var(--lp-brand-grad);
  box-shadow: inset 0 1px 0 rgba(150, 205, 252, 0.55), 0 3px 8px rgba(47, 120, 242, 0.3);
  color: #fff;
}

.icon-btn.is-active:hover {
  color: #fff;
}

.is-flipped {
  transform: rotate(180deg);
}

/* 分段标题 */
.lp-section-title {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
  margin: 12px 12px 8px;
  padding: 4px 8px;
  border-left: 2px solid var(--lp-brand-2);
  background: linear-gradient(270deg, rgba(67, 110, 238, 0) 0%, rgba(67, 110, 238, 0.08) 100%);
  color: var(--lp-brand);
  font-size: 12px;
}

.lp-section-title em {
  margin-left: auto;
  color: var(--lp-text-4);
  font-size: 11px;
  font-style: normal;
}

.lp-section-title em.is-loading {
  color: var(--lp-brand-2);
}

/* 数据源卡片 */
.source-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  flex-shrink: 0;
  gap: 8px;
  padding: 0 12px;
}

.source-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 10px 10px 9px;
  border: 1px solid rgba(255, 255, 255, 0.6);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.38);
  cursor: pointer;
  user-select: none;
  transition: all 0.18s ease;
}

.source-card:hover {
  background: rgba(255, 255, 255, 0.6);
}

.source-card.is-on {
  border-color: rgba(47, 120, 242, 0.55);
  background: rgba(255, 255, 255, 0.82);
  box-shadow: 0 4px 12px rgba(18, 70, 150, 0.14), inset 0 0 0 1px rgba(47, 120, 242, 0.15);
}

.source-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.source-name {
  color: var(--lp-text-2);
  font-size: 13px;
  font-weight: 500;
}

.source-card.is-on .source-name {
  color: var(--lp-text-1);
}

.source-swatch {
  display: block;
  width: 100%;
  height: 14px;
}

.switch {
  position: relative;
  flex-shrink: 0;
  width: 26px;
  height: 15px;
  border-radius: 8px;
  background: rgba(8, 20, 34, 0.18);
  transition: background 0.18s;
}

.switch::after {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
  transition: transform 0.18s;
}

.is-on .switch {
  background: var(--lp-brand-grad);
}

.is-on .switch::after {
  transform: translateX(11px);
}

.opacity-row {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--lp-text-4);
  font-size: 11px;
  cursor: default;
}

.opacity-row input {
  flex: 1;
  width: 0;
  min-width: 0;
  height: 14px;
  margin: 0;
  accent-color: var(--lp-brand);
  cursor: pointer;
}

.opacity-row output {
  width: 30px;
  color: var(--lp-text-3);
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.source-card:not(.is-on) .opacity-row {
  opacity: 0.4;
  pointer-events: none;
}

/* 搜索 */
.lp-search {
  position: relative;
  flex-shrink: 0;
  margin: 12px 12px 4px;
}

.lp-search input {
  width: 100%;
  height: 32px;
  padding: 0 10px 0 30px;
  border: 1px solid rgba(255, 255, 255, 0.7);
  border-radius: 8px;
  outline: none;
  background: rgba(255, 255, 255, 0.55);
  color: var(--lp-text-1);
  font: 12px var(--lp-font);
  transition: all 0.15s;
}

.lp-search input::placeholder {
  color: var(--lp-text-4);
}

.lp-search input:focus {
  border-color: var(--lp-brand-2);
  background: #fff;
  box-shadow: 0 0 0 3px rgba(79, 123, 255, 0.15);
}

.lp-search svg {
  position: absolute;
  top: 9px;
  left: 10px;
  color: var(--lp-text-4);
}

/* 图层树 */
.lp-tree {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 4px 8px 8px;
}

.lp-tree::-webkit-scrollbar {
  width: 4px;
}

.lp-tree::-webkit-scrollbar-thumb {
  border-radius: 2px;
  background: rgba(47, 120, 242, 0.3);
}

.lp-empty,
.items-empty {
  padding: 16px 0;
  color: var(--lp-text-4);
  font-size: 12px;
  text-align: center;
}

.items-empty {
  padding: 8px 0;
}

.group {
  margin-bottom: 4px;
  border-radius: 10px;
  transition: background 0.15s;
}

.group.is-open {
  background: rgba(255, 255, 255, 0.32);
}

.group-row {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 6px;
  border-radius: 10px;
  cursor: pointer;
  user-select: none;
}

.group-row:hover {
  background: rgba(255, 255, 255, 0.5);
}

.chevron {
  flex-shrink: 0;
  color: var(--lp-text-4);
  transition: transform 0.2s;
}

.group.is-open .chevron {
  color: var(--lp-brand);
  transform: rotate(90deg);
}

.group-icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 7px;
  background: rgba(255, 255, 255, 0.75);
  box-shadow: inset 0 0 0 1px rgba(47, 120, 242, 0.15);
  color: var(--lp-brand);
}

.group-name {
  flex: 1;
  color: var(--lp-text-1);
  font-size: 13px;
  font-weight: 500;
}

.group-count {
  min-width: 20px;
  height: 18px;
  padding: 0 6px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.7);
  color: var(--lp-text-3);
  font-size: 11px;
  line-height: 18px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.eye {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--lp-brand);
  cursor: pointer;
}

.eye:hover {
  background: rgba(255, 255, 255, 0.8);
}

.eye.is-off {
  color: var(--lp-text-4);
}

.group.is-hidden .group-name,
.group.is-hidden .group-icon {
  opacity: 0.45;
}

/* 子项 */
.items {
  padding: 0 4px 6px;
}

.item {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) 96px 24px;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 4px 0 6px;
  border-radius: 8px;
  cursor: pointer;
  user-select: none;
  transition: background 0.15s;
}

.item:hover {
  background: rgba(255, 255, 255, 0.7);
}

.item.is-selected {
  background: var(--lp-brand-grad);
  box-shadow: inset 0 1px 0 rgba(150, 205, 252, 0.55), 0 4px 12px rgba(47, 120, 242, 0.35);
}

.item-swatch {
  display: block;
}

.item-fan {
  display: block;
  width: 16px;
  height: 28px;
  object-fit: contain;
  flex-shrink: 0;
}

.item-name {
  overflow: hidden;
  color: var(--lp-text-2);
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-variant-numeric: tabular-nums;
}

.item.is-selected .item-name {
  color: #fff;
}

.progress {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.progress-bar {
  flex: 1;
  height: 4px;
  overflow: hidden;
  border-radius: 2px;
  background: rgba(8, 20, 34, 0.1);
}

.progress-bar i {
  display: block;
  height: 100%;
  border-radius: 2px;
}

.progress-val {
  width: 38px;
  color: var(--lp-text-3);
  font-size: 11px;
  text-align: right;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.item.is-selected .progress-bar {
  background: rgba(255, 255, 255, 0.3);
}

.item.is-selected .progress-bar i {
  background: #fff !important;
}

.item.is-selected .progress-val {
  color: #fff;
}

.locate {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--lp-brand);
  opacity: 0;
  cursor: pointer;
  transition: opacity 0.15s, background 0.15s;
}

.locate:hover {
  background: rgba(255, 255, 255, 0.6);
}

.item:hover .locate,
.item.is-selected .locate {
  opacity: 1;
}

.item.is-selected .locate {
  color: #fff;
}

.item.is-selected .locate:hover {
  background: rgba(255, 255, 255, 0.2);
}

/* 底部状态筛选 */
.lp-foot {
  flex-shrink: 0;
  padding: 10px 12px 12px;
  border-top: 1px solid var(--lp-divider);
  background: rgba(255, 255, 255, 0.22);
}

.lp-foot-title {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
  color: var(--lp-text-4);
  font-size: 11px;
}

.lp-foot-title a {
  color: var(--lp-brand);
  cursor: pointer;
}

.legend {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}

.legend-chip {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 7px 8px;
  border: 1px solid rgba(255, 255, 255, 0.7);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.5);
  cursor: pointer;
  user-select: none;
  transition: all 0.15s;
}

.legend-chip:hover {
  background: rgba(255, 255, 255, 0.8);
}

.legend-chip.is-off {
  background: rgba(255, 255, 255, 0.2);
  opacity: 0.45;
}

.legend-chip-top {
  display: flex;
  align-items: center;
  gap: 5px;
  color: var(--lp-text-3);
  font-size: 11px;
}

.legend-chip-top i {
  width: 12px;
  height: 4px;
  border-radius: 2px;
}

.legend-chip b {
  font-size: 16px;
  font-weight: 600;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.source-legend {
  display: flex;
  gap: 14px;
  margin-top: 10px;
  color: var(--lp-text-3);
  font-size: 11px;
}

.source-legend span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
</style>
