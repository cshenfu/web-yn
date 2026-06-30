<template>
  <div v-if="visible" class="smp" :style="{ left: x + 'px', top: y + 'px' }">

    <!-- 标题栏 -->
    <div class="smp__header">
      <span class="smp__title">{{ meta.title }}</span>
      <button class="smp__close" @click="$emit('close')">×</button>
    </div>

    <!-- 统计区 -->
    <div class="smp__stats" v-if="stats">
      <div class="smp__stat-line smp__stat-line--total">
        <span class="smp__stat-label">总采样数：</span>
        <span class="smp__stat-num">{{ stats.totalSamples }}</span>
      </div>
      <div class="smp__stat-line">
        <span class="smp__stat-label">合格数：</span>
        <span class="smp__stat-num smp--pass">{{ stats.qualifiedSamples }}</span>
        <span class="smp__stat-sep"></span>
        <span class="smp__stat-label">不合格数：</span>
        <span class="smp__stat-num smp--fail">{{ stats.unqualifiedSamples }}</span>
        <span class="smp__stat-sep"></span>
        <span class="smp__stat-label">合格率：</span>
        <span
          class="smp__stat-num"
          :style="{ color: stats.qualificationRate >= 100 ? '#27AE60' : '#E74C3C' }"
        >{{ stats.qualificationRate }}%</span>
      </div>
      <div class="smp__stat-line">
        <span class="smp__stat-label">最小值：</span>
        <span class="smp__stat-num">{{ stats.minValue }}{{ stats.unit }}</span>
        <span class="smp__stat-sep"></span>
        <span class="smp__stat-label">最大值：</span>
        <span class="smp__stat-num">{{ stats.maxValue }}{{ stats.unit }}</span>
        <span class="smp__stat-sep"></span>
        <span class="smp__stat-label">均值：</span>
        <span class="smp__stat-num">{{ stats.meanValue }}{{ stats.unit }}</span>
      </div>
    </div>

    <!-- 采样点详情表格 -->
    <table v-if="p" class="smp__table">
      <thead>
        <tr>
          <th class="smp__th">采样</th>
          <th class="smp__th">指标</th>
          <th class="smp__th">扫描</th>
          <th class="smp__th">设计</th>
        </tr>
      </thead>
      <tbody>
        <!-- 扫描值 / 设计值：各自一列 -->
        <tr>
          <td class="smp__td smp__td--point" rowspan="4">#{{ p.surveypointName }}</td>
          <td class="smp__td smp__td--label">{{ meta.scanLabel }}</td>
          <td class="smp__td">{{ scanValue }}{{ meta.unit }}</td>
          <td class="smp__td">{{ p.designValue }}{{ meta.unit }}</td>
        </tr>
        <!-- 偏差：扫描+设计合并 -->
        <tr>
          <td class="smp__td smp__td--label">偏差</td>
          <td
            class="smp__td"
            colspan="2"
            :style="{ color: Number(p.deviationValue) < 0 ? '#E74C3C' : '#27AE60' }"
          >{{ p.deviationValue }}{{ meta.deviationUnit }}</td>
        </tr>
        <!-- 合格值：合并 -->
        <tr>
          <td class="smp__td smp__td--label">合格值</td>
          <td class="smp__td smp__td--qualify" colspan="2">{{ qualifiedRange }}</td>
        </tr>
        <!-- 校验结果：合并 -->
        <tr>
          <td class="smp__td smp__td--label">校验结果</td>
          <td
            class="smp__td smp__td--result"
            colspan="2"
            :style="{ color: isPass ? '#27AE60' : '#E74C3C' }"
          >{{ p.surveypointStatus }}</td>
        </tr>
      </tbody>
    </table>

  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  visible:   { type: Boolean, default: false },
  x:         { type: Number,  default: 0 },
  y:         { type: Number,  default: 0 },
  indicator: { type: String,  default: '' },
  stats:     { type: Object,  default: null },
  feature:   { type: Object,  default: null },
})

defineEmits(['close'])

const META_MAP = {
  road_width: {
    title:         '宽度',
    scanLabel:     '宽度',
    scanField:     'surveypointWidth',
    unit:          'mm',
    deviationUnit: 'mm',
  },
  road_thickness: {
    title:         '厚度',
    scanLabel:     '厚度',
    scanField:     'surveypointThickness',
    unit:          'mm',
    deviationUnit: 'mm',
  },
  longitudinal_elevation: {
    title:         '纵断高程',
    scanLabel:     '高程',
    scanField:     'surveypointElevation',
    unit:          'm',
    deviationUnit: 'mm',
  },
}

const meta = computed(() =>
  META_MAP[props.indicator] ?? { title: props.indicator, scanLabel: '扫描值', scanField: '', unit: '', deviationUnit: '' }
)

const p = computed(() => props.feature?.properties ?? props.feature ?? null)

const scanValue = computed(() => {
  if (!p.value || !meta.value.scanField) return '-'
  return p.value[meta.value.scanField] ?? '-'
})

const isPass = computed(() => {
  const s = p.value?.surveypointStatus
  return s === '合格' || s === '通过'
})

const qualifiedRange = computed(() => {
  if (!p.value) return '-'
  const lo = p.value.lowerToleranceValue
  const hi = p.value.upperToleranceValue
  if (lo != null && hi != null) return `${lo} ~ ${hi}mm`
  return '大于等于设计值'
})
</script>

<style scoped>
.smp {
  position: fixed;
  width: 400px;
  background: #fff;
  border: 1px solid #D1D5DB;
  border-radius: 6px;
  color: #1F2937;
  font-size: 13px;
  z-index: 9999;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15);
  overflow: hidden;
  pointer-events: auto;
  transform: translate(-50%, calc(-100% - 10px));
}

/* ── 标题栏 ── */
.smp__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: #F3F4F6;
  border-bottom: 1px solid #E5E7EB;
}
.smp__title {
  font-size: 14px;
  font-weight: 600;
  color: #111827;
}
.smp__close {
  background: none;
  border: none;
  color: #6B7280;
  font-size: 18px;
  cursor: pointer;
  line-height: 1;
  padding: 0 2px;
}
.smp__close:hover { color: #111827; }

/* ── 统计区 ── */
.smp__stats {
  padding: 8px 12px 6px;
  border-bottom: 1px solid #E5E7EB;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.smp__stat-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 2px;
  font-size: 12px;
}
.smp__stat-line--total { font-size: 13px; }
.smp__stat-label { color: #6B7280; }
.smp__stat-num   { color: #111827; font-weight: 500; }
.smp__stat-sep   { width: 12px; }
.smp--pass { color: #27AE60 !important; }
.smp--fail { color: #E74C3C !important; }

/* ── 表格 ── */
.smp__table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}
.smp__th {
  background: #F9FAFB;
  color: #6B7280;
  font-size: 12px;
  font-weight: 500;
  text-align: center;
  padding: 5px 4px;
  border: 1px solid #E5E7EB;
}
.smp__th:nth-child(1) { width: 52px; }
.smp__th:nth-child(2) { width: 68px; }
.smp__th:nth-child(3) { width: 100px; }
.smp__th:nth-child(4) { width: 100px; }

.smp__td {
  text-align: center;
  padding: 5px 6px;
  border: 1px solid #E5E7EB;
  color: #1F2937;
  font-size: 12px;
  vertical-align: middle;
}
.smp__td--point {
  font-weight: 600;
  font-size: 13px;
  color: #1F2937;
  background: #F9FAFB;
}
.smp__td--label {
  color: #374151;
  text-align: left;
  padding-left: 8px;
}
.smp__td--qualify {
  color: #374151;
  font-size: 11px;
}
.smp__td--result {
  font-weight: 600;
}
</style>
