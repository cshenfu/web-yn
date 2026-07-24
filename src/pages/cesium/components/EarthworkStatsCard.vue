<script setup>
import { ref, watch, onMounted, onUnmounted, computed } from 'vue'
import * as echarts from 'echarts'

const props = defineProps({
  earthworkStats: { type: Object, default: null }
})

const chartRef = ref(null)
let chart = null

// ─── 颜色 ──────────────────────────────────────────────────
const COLORS = {
  road:       { solid: '#3B82F6', light: 'rgba(59,130,246,0.35)' },  // 蓝
  turbine:    { solid: '#10B981', light: 'rgba(16,185,129,0.35)' },  // 绿
  substation: { solid: '#F59E0B', light: 'rgba(245,158,11,0.35)'  },  // 橙黄
}

// ─── 汇总数据 ───────────────────────────────────────────────
const fmtNum = (v) => {
  if (v == null) return '-'
  const n = Number(v)
  if (n >= 10000) return (n / 10000).toFixed(2) + '万'
  return n.toFixed(2)
}

const totalExcavation = computed(() => fmtNum(props.earthworkStats?.totalExcavationVolume))
const totalFill       = computed(() => fmtNum(props.earthworkStats?.totalFillVolume))
const earthBalance    = computed(() => {
  const e = props.earthworkStats?.totalExcavationVolume
  const f = props.earthworkStats?.totalFillVolume
  if (e == null || f == null) return '-'
  return fmtNum(Math.abs(e - f))
})

// ─── 构建 12 个月的数据轴 ─────────────────────────────────
const buildMonthlyArrays = (stats) => {
  // 以当前年份的 1-12 月为 x 轴（若数据跨年则取数据中出现的年份最多的那年）
  const monthly = stats?.monthlyData ?? []
  // 推断年份
  const yearStr = monthly[0]?.yearMonth?.slice(0, 4) ?? new Date().getFullYear().toString()

  const months = Array.from({ length: 12 }, (_, i) => {
    const mm = String(i + 1).padStart(2, '0')
    return `${yearStr}-${mm}`
  })

  const byKey = {}
  monthly.forEach(d => { byKey[d.yearMonth] = d })

  return months.map(ym => {
    const d = byKey[ym] || {}
    return {
      label:              ym.slice(5).replace(/^0/, '') + '月',
      roadExcavation:     d.roadExcavation     ?? 0,
      roadFill:           d.roadFill           ?? 0,
      turbineExcavation:  d.turbineHoistExcavation ?? 0,
      turbineFill:        d.turbineHoistFill       ?? 0,
      subExcavation:      d.substationExcavation ?? 0,
      subFill:            d.substationFill       ?? 0,
    }
  })
}

// ─── ECharts 初始化 ────────────────────────────────────────
const initChart = (stats) => {
  if (!chartRef.value) return
  if (chart) chart.dispose()
  chart = echarts.init(chartRef.value)

  const rows   = buildMonthlyArrays(stats)
  const labels = rows.map(r => r.label)

  const makeSeries = (name, data, color, stack, isBottom) => ({
    name,
    type: 'bar',
    stack,
    barMaxWidth: 14,
    data,
    itemStyle: {
      color,
      borderRadius: isBottom ? [0, 0, 3, 3] : [3, 3, 0, 0],
    },
    // 隐藏 legend 里的填方系列（只用挖方 series 代表颜色）
    legendHoverLink: !isBottom,
    silent: false,
  })

  chart.setOption({
    backgroundColor: 'transparent',
    grid: { top: 40, right: 12, bottom: 24, left: 46, containLabel: false },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      backgroundColor: 'rgba(20,30,55,0.9)',
      borderColor: 'rgba(0,0,0,0.1)',
      textStyle: { color: '#fff', fontSize: 11 },
      formatter: (params) => {
        const month = params[0]?.axisValue ?? ''
        // 按 stack 分组，累加总量（挖方+填方）
        const groups = {}
        params.forEach(p => {
          const key = p.seriesName.replace('-填方', '')
          if (!groups[key]) groups[key] = { name: key, total: 0, color: '' }
          groups[key].total += (p.value || 0)
          if (!p.seriesName.includes('填方')) groups[key].color = p.color
        })
        let html = `<div style="font-weight:600;margin-bottom:4px">${month}</div>`
        Object.values(groups).forEach(g => {
          html += `<div style="display:flex;align-items:center;gap:6px;margin-bottom:2px">
            <span style="width:8px;height:8px;border-radius:2px;background:${g.color};display:inline-block;flex-shrink:0"></span>
            <span>${g.name}</span>
            <span style="margin-left:8px;font-weight:600">${g.total.toFixed(1)} m³</span>
          </div>`
        })
        return html
      }
    },
    legend: {
      data: ['道路', '风机基础', '升压站'],
      textStyle: { color: '#6b7a99', fontSize: 11 },
      top: 0, left: 0,
      itemWidth: 14, itemHeight: 8,
      icon: 'rect',
    },
    xAxis: {
      type: 'category',
      data: labels,
      axisLabel: { color: '#6b7a99', fontSize: 10 },
      axisLine:  { lineStyle: { color: 'rgba(0,0,0,0.12)' } },
      axisTick:  { show: false },
    },
    yAxis: {
      type: 'value',
      axisLabel: {
        color: '#6b7a99', fontSize: 10,
        formatter: v => v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v
      },
      axisLine:  { lineStyle: { color: 'rgba(0,0,0,0.12)' } },
      axisTick:  { show: false },
      splitLine: { lineStyle: { color: 'rgba(0,0,0,0.06)' } },
    },
    series: [
      // ── 填方在下（半透明浅色）──────────────────────────────
      makeSeries('道路-填方',    rows.map(r => r.roadFill),          COLORS.road.light,       'road',       true),
      // 挖方在上（实色）
      makeSeries('道路',         rows.map(r => r.roadExcavation),    COLORS.road.solid,       'road',       false),

      makeSeries('风机基础-填方', rows.map(r => r.turbineFill),      COLORS.turbine.light,    'turbine',    true),
      makeSeries('风机基础',      rows.map(r => r.turbineExcavation), COLORS.turbine.solid,   'turbine',    false),

      makeSeries('升压站-填方',  rows.map(r => r.subFill),           COLORS.substation.light, 'substation', true),
      makeSeries('升压站',        rows.map(r => r.subExcavation),    COLORS.substation.solid, 'substation', false),
    ]
  })
}

const handleResize = () => chart?.resize()

watch(() => props.earthworkStats, val => { if (val) initChart(val) }, { immediate: true })

onMounted(() => {
  window.addEventListener('resize', handleResize)
  if (props.earthworkStats) initChart(props.earthworkStats)
})
onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  chart?.dispose()
  chart = null
})
</script>

<template>
  <div class="card">
    <!-- 标题 -->
    <div class="card-title">挖填方统计</div>

    <!-- 汇总数据行 -->
    <div class="summary-bar">
      <div class="summary-label">
        <span>总体</span>
        <span>情况</span>
      </div>
      <div class="summary-divider"></div>

      <div class="stat-item">
        <div class="stat-num">{{ totalExcavation }}<span class="stat-unit">m³</span></div>
        <div class="stat-desc">累计挖方</div>
      </div>

      <div class="stat-item">
        <div class="stat-num">{{ totalFill }}<span class="stat-unit">m³</span></div>
        <div class="stat-desc">累计填方</div>
      </div>

      <div class="stat-item">
        <div class="stat-num">{{ earthBalance }}<span class="stat-unit">m³</span></div>
        <div class="stat-desc">土石方平衡</div>
      </div>
    </div>

    <!-- 图表主体 -->
    <div ref="chartRef" class="chart-body"></div>
    <div v-if="!earthworkStats" class="empty">暂无数据</div>
  </div>
</template>

<style scoped>
.card {
  background: rgba(255, 255, 255, 0.88);
  border-radius: 10px;
  padding: 14px 16px 10px;
  box-shadow: 0 2px 16px rgba(0, 0, 0, 0.08);
  backdrop-filter: blur(8px);
  color: #1a2035;
  display: flex;
  flex-direction: column;
  height: 100%;
  box-sizing: border-box;
}

.card-title {
  font-size: 14px;
  font-weight: 700;
  color: #1a2035;
  margin-bottom: 10px;
  flex-shrink: 0;
}

/* ── 汇总行 ──────────────────────────────────────────────── */
.summary-bar {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 14px;
  background: rgba(0, 0, 0, 0.03);
  border-radius: 8px;
  margin-bottom: 10px;
  flex-shrink: 0;
}

.summary-label {
  display: flex;
  flex-direction: column;
  align-items: center;
  font-size: 11px;
  color: #6b7a99;
  line-height: 1.4;
  white-space: nowrap;
  flex-shrink: 0;
}

.summary-divider {
  width: 1px;
  height: 36px;
  background: rgba(0, 0, 0, 0.1);
  flex-shrink: 0;
}

.stat-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.stat-num {
  font-size: 20px;
  font-weight: 700;
  color: #1a2035;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.stat-unit {
  font-size: 12px;
  font-weight: 500;
  color: #6b7a99;
  margin-left: 1px;
}

.stat-desc {
  font-size: 11px;
  color: #9aa3b5;
  white-space: nowrap;
}

/* ── 图表 ────────────────────────────────────────────────── */
.chart-body {
  flex: 1;
  min-height: 0;
  width: 100%;
}

.empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #9aa3b5;
  font-size: 12px;
}
</style>
