<template>
  <div v-if="visible" class="ezp" :style="{ left: `${x}px`, top: `${y}px` }">
    <div
      v-for="item in items"
      :key="item.key"
      class="ezp__row"
      :class="`ezp__row--${item.tone}`"
    >
      <span class="ezp__label">{{ item.label }}：</span>
      <span class="ezp__value">{{ item.value }}</span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  visible: { type: Boolean, default: false },
  x: { type: Number, default: 0 },
  y: { type: Number, default: 0 },
  /** 命中的 cutFillZone（{ ...properties, geometry }） */
  zone: { type: Object, default: null },
})

/**
 * 数值格式化后拼接单位；空值 / '-' 不拼。
 *
 * @param {*} val - 原始值
 * @param {string} [unit] - 单位
 * @returns {string} 带单位文本
 */
function formatWithUnit(val, unit) {
  if (val == null || val === '') return '-'
  const n = Number(val)
  const text = Number.isFinite(n) ? n.toFixed(2) : String(val)
  return unit ? `${text}${unit}` : text
}

/**
 * 把 zone 解析成「填方 / 挖方」行；字段名做多键兼容。
 *
 * @returns {Array<{key: string, label: string, value: string, tone: string}>}
 */
const items = computed(() => {
  const z = props.zone ?? {}
  const unit = z.unit ?? z.volumeUnit ?? 'm³'
  const type = z.featureType ?? z.type ?? z.zoneType
  const cut = z.excavationValue ?? z.cutValue ?? z.cutVolume ?? z.excavationVolume
  const fill = z.backfillValue ?? z.fillValue ?? z.fillVolume ?? z.backfillVolume
  const volume = z.volume ?? z.value ?? z.area

  const list = []
  if (type === 'cut' || type === 'excavation' || type === '挖方') {
    list.push({ key: 'cut', label: '挖方', value: formatWithUnit(cut ?? volume, unit), tone: 'cut' })
  } else if (type === 'fill' || type === 'backfill' || type === '填方') {
    list.push({ key: 'fill', label: '填方', value: formatWithUnit(fill ?? volume, unit), tone: 'fill' })
  } else {
    // 未标记类型：有哪个显示哪个
    if (cut != null) list.push({ key: 'cut', label: '挖方', value: formatWithUnit(cut, unit), tone: 'cut' })
    if (fill != null) list.push({ key: 'fill', label: '填方', value: formatWithUnit(fill, unit), tone: 'fill' })
    if (!list.length) {
      list.push({ key: 'v', label: '土石方', value: formatWithUnit(volume, unit), tone: 'neutral' })
    }
  }
  return list
})
</script>

<style scoped>
.ezp {
  position: fixed;
  z-index: 2100;
  min-width: 120px;
  max-width: 220px;
  padding: 8px 12px;
  box-sizing: border-box;
  background: rgba(15, 23, 42, 0.88);
  border-radius: 6px;
  color: #fff;
  font-family: 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif;
  font-size: 13px;
  line-height: 20px;
  pointer-events: none;
  transform: translate(10px, -50%);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
  backdrop-filter: blur(2px);
}

.ezp__row {
  display: flex;
  align-items: baseline;
  white-space: nowrap;
}

.ezp__label { opacity: 0.75; }
.ezp__value { font-weight: 600; font-variant-numeric: tabular-nums; }

/* 挖方：橙 */
.ezp__row--cut .ezp__value { color: #FFA940; }
/* 填方：绿 */
.ezp__row--fill .ezp__value { color: #52C41A; }
/* 兜底：白 */
.ezp__row--neutral .ezp__value { color: #FFFFFF; }
</style>