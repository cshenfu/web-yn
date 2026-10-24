<script setup>
import { ref, watch, onMounted, onUnmounted, nextTick } from 'vue'
import * as echarts from 'echarts'
import AnalysisStatPanel from './AnalysisStatPanel.vue'
import {
  ANALYSIS_AXIS_LABEL,
  ANALYSIS_AXIS_LINE,
  ANALYSIS_FONT,
  ANALYSIS_LEGEND_TEXT,
  ANALYSIS_SPLIT_LINE,
  ANALYSIS_TOOLTIP,
  LINE_SERIES_COLORS,
  observeChartResize,
} from './analysisChartTheme'

const props = defineProps({
  progressTrend: { type: Object, default: null },
})

const chartRef = ref(null)
let chart = null
let stopObserve = () => {}

const COLORS = LINE_SERIES_COLORS

/**
 * 生成一条施工进度折线。
 *
 * @param {string} name - 图例名称
 * @param {Array<number|null>} data - 月进度
 * @param {string} color - 线条颜色
 * @returns {object} echarts series
 */
function makeLineSeries(name, data, color) {
  return {
    name,
    type: 'line',
    smooth: true,
    symbol: 'circle',
    symbolSize: 6,
    data,
    lineStyle: { color, width: 2 },
    itemStyle: { color, borderColor: '#FFFFFF', borderWidth: 1 },
  }
}

/**
 * 横轴月份标签。跨年时带年份，避免不同年的同月重叠。
 *
 * @param {Array<object>} monthlyData - 月进度
 * @returns {string[]} 轴标签
 */
function buildProgressMonthLabels(monthlyData) {
  const yearMonths = (monthlyData || []).map((item) => item.yearMonth || '')
  const showYear = new Set(yearMonths.map((item) => item.slice(0, 4))).size > 1
  return yearMonths.map((item) => {
    const month = item.slice(5)
    return showYear ? `${item.slice(0, 4)}/${month.replace(/^0/, '')}` : month
  })
}

/**
 * 生成施工进度四条折线。
 *
 * @param {Array<object>} monthlyData - 月进度
 * @returns {Array<object>} echarts series 列表
 */
function buildProgressSeries(monthlyData) {
  return [
    makeLineSeries('道路', monthlyData.map((item) => item.roadProgress), COLORS.road),
    makeLineSeries('风机', monthlyData.map((item) => item.turbineProgress), COLORS.turbine),
    makeLineSeries('吊装', monthlyData.map((item) => item.hoistProgress), COLORS.hoist),
    makeLineSeries(
      '升压站',
      monthlyData.map((item) => item.substationProgress),
      COLORS.substation,
    ),
  ]
}

/**
 * 生成施工进度折线图配置。
 *
 * @param {object} trend - 进度趋势
 * @returns {object} echarts option
 */
function buildLineOption(trend) {
  const months = buildProgressMonthLabels(trend.monthlyData)
  return {
    backgroundColor: 'transparent',
    textStyle: { fontFamily: ANALYSIS_FONT },
    grid: { top: 36, right: 8, bottom: 8, left: 8, containLabel: true },
    tooltip: {
      ...ANALYSIS_TOOLTIP,
      trigger: 'axis',
      valueFormatter: (value) => (value != null ? Number(value).toFixed(1) + '%' : '-'),
    },
    legend: {
      data: ['道路', '风机', '吊装', '升压站'],
      textStyle: ANALYSIS_LEGEND_TEXT,
      top: 0,
      left: 'center',
      itemWidth: 8,
      itemHeight: 8,
      icon: 'circle',
    },
    xAxis: {
      type: 'category',
      data: months,
      axisLabel: {
        ...ANALYSIS_AXIS_LABEL,
        hideOverlap: true,
        rotate: months.length > 12 ? 35 : 0,
      },
      axisLine: ANALYSIS_AXIS_LINE,
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value',
      min: 0,
      max: 100,
      axisLabel: { ...ANALYSIS_AXIS_LABEL, formatter: '{value}%' },
      axisLine: ANALYSIS_AXIS_LINE,
      axisTick: { show: false },
      splitLine: ANALYSIS_SPLIT_LINE,
    },
    series: buildProgressSeries(trend.monthlyData),
  }
}

/**
 * 创建或重建进度折线图。
 *
 * @param {object|null|undefined} trend - 进度趋势
 * @returns {void}
 */
function initChart(trend) {
  if (!chartRef.value || !trend?.monthlyData?.length) return
  if (chart) chart.dispose()
  chart = echarts.init(chartRef.value)
  chart.setOption(buildLineOption(trend))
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

watch(() => props.progressTrend, async (value) => {
  if (!value) return
  await nextTick()
  initChart(value)
}, { immediate: true })

onMounted(() => {
  window.addEventListener('resize', handleResize)
  stopObserve = observeChartResize(() => chart, chartRef.value)
  if (props.progressTrend) initChart(props.progressTrend)
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  stopObserve()
  chart?.dispose()
  chart = null
})
</script>

<template>
  <AnalysisStatPanel title="项目施工进度">
    <div ref="chartRef" class="chart-body"></div>
    <div v-if="!progressTrend" class="empty">暂无数据</div>
  </AnalysisStatPanel>
</template>

<style scoped>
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
