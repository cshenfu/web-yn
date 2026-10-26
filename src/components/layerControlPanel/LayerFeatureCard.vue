<script setup>
import { computed } from 'vue'
import { GROUP_DEFS, STATUS_DEFS, canOpenLayerCompare } from './layerConfig'

defineOptions({ name: 'LayerFeatureCard' })

const props = defineProps({
  /** 选中的要素 LayerItem */
  item: { type: Object, default: null },
  visible: { type: Boolean, default: false },
  /** 锚点视口坐标 */
  x: { type: Number, default: 0 },
  y: { type: Number, default: 0 },
})

const emit = defineEmits(['compare'])

const canCompare = computed(() => canOpenLayerCompare(props.item))

const GROUP_LABELS = Object.fromEntries(GROUP_DEFS.map((def) => [def.key, def.label]))

const status = computed(() => (props.item?.status ? STATUS_DEFS[props.item.status] : null))

const rows = computed(() => (props.item ? buildRows(props.item) : []))

/**
 * 米转千米文本。
 *
 * @param {number} meters - 长度，单位 m
 * @returns {string} 如 1.25 km，无效时为 --
 */
function formatKm(meters) {
  return Number.isFinite(meters) ? `${(meters / 1000).toFixed(2)} km` : '--'
}

/**
 * 道路长度相关行：设计长度、施工长度、偏差。
 *
 * @param {object} item - 道路 LayerItem
 * @returns {Array<{label: string, value: string}>} 信息行
 */
function buildRoadRows(item) {
  if (!item.buildLoaded) return [{ label: '施工中心线', value: '加载中…' }]
  const { buildLength, designLength, deviation } = item.metrics
  if (!Number.isFinite(buildLength)) return [{ label: '施工中心线', value: '暂无' }]
  return [
    { label: '设计长度', value: formatKm(designLength) },
    { label: '施工长度', value: formatKm(buildLength) },
    { label: '长度偏差', value: Number.isFinite(deviation) ? `${deviation.toFixed(1)} m` : '--' },
  ]
}

/**
 * 组装信息卡内容行。
 *
 * @param {object} item - LayerItem
 * @returns {Array<{label: string, value: string}>} 信息行
 */
function buildRows(item) {
  if (item.groupKey === 'area') return [{ label: '类型', value: '设计范围' }]
  const rowsOut = [
    { label: '施工进度', value: item.progress == null ? '--' : `${item.progress}%` },
    { label: '开工日期', value: item.startDate || '--' },
  ]
  if (item.status === 'done') rowsOut.push({ label: '完工日期', value: item.finishDate || '--' })
  if (item.groupKey === 'road') rowsOut.push(...buildRoadRows(item))
  return rowsOut
}

/**
 * 点击查看指标对比，跳转对应点云页。
 *
 * @returns {void}
 */
function handleCompare() {
  emit('compare', props.item)
}
</script>

<template>
  <div
    v-if="visible && item"
    class="feature-card"
    :style="{ left: `${x}px`, top: `${y}px` }"
  >
    <div class="fc-head">
      <div class="fc-title">
        <span class="fc-group">{{ GROUP_LABELS[item.groupKey] }}</span>
        <b>{{ item.name }}</b>
      </div>
      <span v-if="status" class="fc-tag" :style="{ background: status.color }">
        {{ status.label }}
      </span>
    </div>
    <div v-for="row in rows" :key="row.label" class="fc-row">
      <span>{{ row.label }}</span>
      <span class="fc-val">{{ row.value }}</span>
    </div>
    <div v-if="canCompare" class="fc-actions">
      <button type="button" class="fc-compare" @click.stop="handleCompare">
        查看指标对比
      </button>
    </div>
  </div>
</template>

<style scoped>
.feature-card {
  position: fixed;
  z-index: 620;
  width: 200px;
  box-sizing: border-box;
  padding: 10px 12px;
  border-radius: 12px;
  background: linear-gradient(180deg, rgba(225, 239, 255, 0.92) 0%, rgba(159, 202, 253, 0.95) 100%);
  border: 1px solid rgba(70, 140, 230, 0.28);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.55),
    0 10px 24px rgba(18, 70, 150, 0.25);
  backdrop-filter: blur(6px);
  color: #081422;
  font-family: 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif;
  font-size: 12px;
  transform: translate(-50%, calc(-100% - 16px));
  pointer-events: none;
}

.feature-card::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: -6px;
  width: 10px;
  height: 10px;
  transform: translateX(-50%) rotate(45deg);
  background: rgba(162, 204, 253, 0.98);
  border-right: 1px solid rgba(70, 140, 230, 0.28);
  border-bottom: 1px solid rgba(70, 140, 230, 0.28);
}

.fc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}

.fc-title {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
}

.fc-title b {
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.fc-group {
  flex-shrink: 0;
  color: #4A5563;
  font-size: 11px;
}

.fc-tag {
  flex-shrink: 0;
  padding: 1px 7px;
  border-radius: 9px;
  color: #fff;
  font-size: 11px;
  line-height: 16px;
}

.fc-row {
  display: flex;
  justify-content: space-between;
  color: #4A5563;
  line-height: 20px;
}

.fc-val {
  color: #081422;
  font-variant-numeric: tabular-nums;
}

.fc-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
}

.fc-compare {
  height: 26px;
  padding: 0 12px;
  border: 1px solid rgba(70, 140, 230, 0.4);
  border-radius: 8px;
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.78) 0%,
    rgba(186, 216, 255, 0.92) 100%
  );
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7), 0 2px 6px rgba(18, 70, 150, 0.16);
  color: #1169F5;
  font: 500 12px/1 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif;
  white-space: nowrap;
  cursor: pointer;
  pointer-events: auto;
}

.fc-compare:hover {
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.92) 0%,
    rgba(170, 206, 252, 0.98) 100%
  );
  color: #0d5de0;
}
</style>
