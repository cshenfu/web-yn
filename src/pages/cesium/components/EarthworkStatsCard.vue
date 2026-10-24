<script setup>
import { ref, watch, onMounted, onUnmounted, computed, nextTick } from 'vue'
import * as echarts from 'echarts'
import AnalysisStatPanel from './AnalysisStatPanel.vue'
import {
  ANALYSIS_AXIS_LABEL,
  ANALYSIS_AXIS_LINE,
  ANALYSIS_FONT,
  ANALYSIS_LEGEND_TEXT,
  ANALYSIS_SPLIT_LINE,
  ANALYSIS_TOOLTIP,
  BAR_SERIES_COLORS,
  observeChartResize,
} from './analysisChartTheme'

const props = defineProps({
  earthworkStats: { type: Object, default: null },
})

const chartRef = ref(null)
let chart = null
let stopObserve = () => {}

const COLORS = BAR_SERIES_COLORS

/**
 * 数值展示。大于等于 1 万时改为万，其余保留两位小数。
 *
 * @param {number|null|undefined} value - 原始数值
 * @returns {string} 展示文案
 */
function formatVolume(value) {
  if (value == null) return '-'
  const number = Number(value)
  if (number >= 10000) return (number / 10000).toFixed(2) + '万'
  return number.toFixed(2)
}

const totalExcavation = computed(() => formatVolume(props.earthworkStats?.totalExcavationVolume))
const totalFill = computed(() => formatVolume(props.earthworkStats?.totalFillVolume))
const earthBalance = computed(() => formatEarthBalance(props.earthworkStats))

/**
 * 计算土石方平衡绝对值。
 *
 * @param {object|null|undefined} stats - 挖填方统计
 * @returns {string} 平衡量展示文案
 */
function formatEarthBalance(stats) {
  const excavation = stats?.totalExcavationVolume
  const fill = stats?.totalFillVolume
  if (excavation == null || fill == null) return '-'
  return formatVolume(Math.abs(excavation - fill))
}

/**
 * 按时间顺序展开挖填方月份。单年补齐 12 个月，跨年保留起止之间全部月份。
 *
 * @param {object|null|undefined} stats - 挖填方统计
 * @returns {Array<object>} 图表用的月数据
 */
function buildMonthlyArrays(stats) {
  const monthly = stats?.monthlyData ?? []
  const keys = listEarthworkMonths(monthly)
  const byKey = {}
  monthly.forEach((item) => {
    const parsed = parseYearMonth(item?.yearMonth)
    if (!parsed) return
    byKey[`${parsed.year}-${String(parsed.month).padStart(2, '0')}`] = item
  })
  const showYear = isMultiYearMonths(keys)
  return keys.map((yearMonth) =>
    toMonthlyRow(yearMonth, byKey[yearMonth] || {}, showYear),
  )
}

/**
 * 生成横轴年月。无数据或单年时补齐该年 1–12 月；跨年则从最早补到最晚。
 *
 * @param {Array<object>} monthly - 接口月数据
 * @returns {string[]} YYYY-MM 列表
 */
function listEarthworkMonths(monthly) {
  const parsed = (monthly || [])
    .map((item) => parseYearMonth(item?.yearMonth))
    .filter(Boolean)
    .sort((a, b) => a.time - b.time)
  const year = parsed[0]?.year ?? new Date().getFullYear()
  const last = parsed[parsed.length - 1]
  if (!parsed.length || parsed[0].year === last.year) {
    return enumerateYearMonths({ year, month: 1 }, { year, month: 12 })
  }
  return enumerateYearMonths(parsed[0], last)
}

/**
 * 解析年月字符串。
 *
 * @param {string|undefined} yearMonth - YYYY-MM
 * @returns {{ year: number, month: number, time: number } | null} 解析结果
 */
function parseYearMonth(yearMonth) {
  const match = /^(\d{4})-(\d{1,2})/.exec(String(yearMonth || ''))
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  if (month < 1 || month > 12) return null
  return { year, month, time: year * 12 + month }
}

/**
 * 从起止年月按月枚举 YYYY-MM。
 *
 * @param {{ year: number, month: number }} start - 起始年月
 * @param {{ year: number, month: number }} end - 结束年月
 * @returns {string[]} 连续年月
 */
function enumerateYearMonths(start, end) {
  const keys = []
  let year = start.year
  let month = start.month
  while (year < end.year || (year === end.year && month <= end.month)) {
    keys.push(`${year}-${String(month).padStart(2, '0')}`)
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }
  return keys
}

/**
 * 判断年月列表是否跨年。
 *
 * @param {string[]} keys - YYYY-MM 列表
 * @returns {boolean} 跨年则为 true
 */
function isMultiYearMonths(keys) {
  return new Set(keys.map((key) => key.slice(0, 4))).size > 1
}

/**
 * 组装单月挖填方。
 *
 * @param {string} yearMonth - 年月，格式 YYYY-MM
 * @param {object} item - 该月原始数据
 * @param {boolean} showYear - 跨年时横轴带年份
 * @returns {object} 图表用的月数据
 */
function toMonthlyRow(yearMonth, item, showYear = false) {
  const month = yearMonth.slice(5).replace(/^0/, '')
  const label = showYear ? `${yearMonth.slice(0, 4)}/${month}` : `${month}月`
  return {
    label,
    roadExcavation: item.roadExcavation ?? 0,
    roadFill: item.roadFill ?? 0,
    turbineExcavation: item.turbineHoistExcavation ?? 0,
    turbineFill: item.turbineHoistFill ?? 0,
    subExcavation: item.substationExcavation ?? 0,
    subFill: item.substationFill ?? 0,
  }
}

/**
 * 组装一组堆叠柱。
 *
 * @param {string} name - 系列名
 * @param {number[]} data - 数值
 * @param {string} color - 柱颜色
 * @param {string} stack - 堆叠组
 * @param {boolean} isBottom - 是否为底部填方
 * @returns {object} echarts series
 */
function makeSeries(name, data, color, stack, isBottom) {
  return {
    name,
    type: 'bar',
    stack,
    barMaxWidth: 12,
    data,
    itemStyle: {
      color,
      borderRadius: isBottom ? [0, 0, 0, 0] : [2, 2, 0, 0],
    },
    legendHoverLink: !isBottom,
  }
}

/**
 * 柱状图悬浮提示。同一工程的挖方和填方合并展示。
 *
 * @param {Array<object>} params - echarts 提示参数
 * @returns {string} 提示 HTML
 */
function formatBarTooltip(params) {
  const month = params[0]?.axisValue ?? ''
  const groups = {}
  params.forEach((item) => {
    const key = item.seriesName.replace('-填方', '')
    if (!groups[key]) groups[key] = { name: key, total: 0, color: '' }
    groups[key].total += item.value || 0
    if (!item.seriesName.includes('填方')) groups[key].color = item.color
  })
  const rows = Object.values(groups).map(tooltipRow).join('')
  return `<div style="font-weight:500;margin-bottom:4px">${month}</div>${rows}`
}

/**
 * 拼一条柱状图提示。
 *
 * @param {object} group - 合并后的工程量
 * @param {string} group.name - 工程名称
 * @param {number} group.total - 挖填合计
 * @param {string} group.color - 色块颜色
 * @returns {string} 提示 HTML
 */
function tooltipRow(group) {
  const swatch = [
    'width:8px',
    'height:8px',
    'border-radius:2px',
    `background:${group.color}`,
    'display:inline-block',
  ].join(';')
  const rowStyle = 'display:flex;align-items:center;gap:6px;margin-bottom:2px'
  const total = `${group.total.toFixed(1)} m³`
  return `<div style="${rowStyle}"><span style="${swatch}"></span>`
    + `<span>${group.name}</span><span style="margin-left:8px">${total}</span></div>`
}

/**
 * 纵轴刻度。千以上缩写成 k。
 *
 * @param {number} value - 原始刻度
 * @returns {string} 刻度文案
 */
function formatAxisTick(value) {
  return value >= 1000 ? (value / 1000).toFixed(0) + 'k' : String(value)
}

/**
 * 生成挖填方柱状图配置。
 *
 * @param {object|null|undefined} stats - 挖填方统计
 * @returns {object} echarts option
 */
function buildBarOption(stats) {
  const rows = buildMonthlyArrays(stats)
  return {
    backgroundColor: 'transparent',
    textStyle: { fontFamily: ANALYSIS_FONT },
    grid: { top: 28, right: 8, bottom: 8, left: 8, containLabel: true },
    tooltip: {
      ...ANALYSIS_TOOLTIP,
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: formatBarTooltip,
    },
    legend: {
      data: ['道路', '风机基础', '升压站'],
      textStyle: ANALYSIS_LEGEND_TEXT,
      top: 0,
      right: 0,
      itemWidth: 10,
      itemHeight: 10,
      icon: 'rect',
    },
    xAxis: {
      type: 'category',
      data: rows.map((row) => row.label),
      axisLabel: {
        ...ANALYSIS_AXIS_LABEL,
        hideOverlap: true,
        rotate: rows.length > 12 ? 35 : 0,
      },
      axisLine: ANALYSIS_AXIS_LINE,
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      axisLabel: { ...ANALYSIS_AXIS_LABEL, formatter: formatAxisTick },
      axisLine: ANALYSIS_AXIS_LINE,
      axisTick: { show: false },
      splitLine: ANALYSIS_SPLIT_LINE,
    },
    series: buildBarSeries(rows),
  }
}

/**
 * 按道路、风机基础、升压站生成挖方和填方柱。
 *
 * @param {Array<object>} rows - 月数据
 * @returns {Array<object>} echarts series 列表
 */
function buildBarSeries(rows) {
  return [
    makeSeries('道路-填方', rows.map((row) => row.roadFill), COLORS.road.light, 'road', true),
    makeSeries('道路', rows.map((row) => row.roadExcavation), COLORS.road.solid, 'road', false),
    makeSeries(
      '风机基础-填方',
      rows.map((row) => row.turbineFill),
      COLORS.turbine.light,
      'turbine',
      true,
    ),
    makeSeries(
      '风机基础',
      rows.map((row) => row.turbineExcavation),
      COLORS.turbine.solid,
      'turbine',
      false,
    ),
    makeSeries(
      '升压站-填方',
      rows.map((row) => row.subFill),
      COLORS.substation.light,
      'substation',
      true,
    ),
    makeSeries(
      '升压站',
      rows.map((row) => row.subExcavation),
      COLORS.substation.solid,
      'substation',
      false,
    ),
  ]
}

/**
 * 创建或重建挖填方图。
 *
 * @param {object|null|undefined} stats - 挖填方统计
 * @returns {void}
 */
function initChart(stats) {
  if (!chartRef.value) return
  if (chart) chart.dispose()
  chart = echarts.init(chartRef.value)
  chart.setOption(buildBarOption(stats))
  chart.resize()
}

/**
 * 容器尺寸变化时重绘图表。
 *
 * @returns {void}
 */
function handleResize() {
  chart?.resize()
}

watch(() => props.earthworkStats, async (value) => {
  if (!value) return
  await nextTick()
  initChart(value)
}, { immediate: true })

onMounted(() => {
  window.addEventListener('resize', handleResize)
  stopObserve = observeChartResize(() => chart, chartRef.value)
  if (props.earthworkStats) initChart(props.earthworkStats)
})
onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  stopObserve()
  chart?.dispose()
  chart = null
})
</script>

<template>
  <AnalysisStatPanel title="挖填方统计">
    <div class="summary-bar">
      <div class="stat-item">
        <div class="stat-num">{{ totalExcavation }}</div>
        <div class="stat-desc">累计挖方（m³）</div>
      </div>
      <div class="summary-divider"></div>
      <div class="stat-item">
        <div class="stat-num">{{ totalFill }}</div>
        <div class="stat-desc">累计填方（m³）</div>
      </div>
      <div class="summary-divider"></div>
      <div class="stat-item">
        <div class="stat-num">{{ earthBalance }}</div>
        <div class="stat-desc">土石方平衡（m³）</div>
      </div>
    </div>
    <div ref="chartRef" class="chart-body"></div>
    <div v-if="!earthworkStats" class="empty">暂无数据</div>
  </AnalysisStatPanel>
</template>

<style scoped>
.summary-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  box-sizing: border-box;
  width: 100%;
  min-height: 61px;
  padding: 8px 32px;
  flex-shrink: 0;
}

.summary-divider {
  width: 1px;
  height: 36px;
  background: var(--asp-head-divider, rgba(0, 82, 217, 0.16));
  flex-shrink: 0;
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
}

.stat-num {
  color: #081422;
  font-size: 20px;
  font-weight: 400;
  line-height: 28px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.stat-desc {
  color: #3A4553;
  font-size: 12px;
  font-weight: 400;
  line-height: 14px;
  white-space: nowrap;
}

.chart-body {
  flex: 1;
  min-height: 0;
  width: 100%;
}

.empty {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1;
  color: #4A5563;
  font-size: 12px;
  line-height: 14px;
}
</style>
