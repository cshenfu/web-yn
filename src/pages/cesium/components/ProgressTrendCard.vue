<script setup>
import { ref, watch, onMounted, onUnmounted } from 'vue'
import * as echarts from 'echarts'

const props = defineProps({
  progressTrend: { type: Object, default: null }
})

const chartRef = ref(null)
let chart = null

const COLORS = { road: '#266FFF', turbine: '#00C896', hoist: '#FF9F43', substation: '#EE5A24' }

const initChart = (trend) => {
  if (!chartRef.value || !trend?.monthlyData?.length) return
  if (chart) chart.dispose()
  chart = echarts.init(chartRef.value)

  const months = trend.monthlyData.map(d => d.yearMonth.slice(5))

  chart.setOption({
    backgroundColor: 'transparent',
    grid: { top: 28, right: 12, bottom: 24, left: 36, containLabel: false },
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(20,30,55,0.9)',
      borderColor: 'rgba(0,0,0,0.1)',
      textStyle: { color: '#fff', fontSize: 12 },
      valueFormatter: v => v != null ? v.toFixed(1) + '%' : '-'
    },
    legend: {
      data: ['道路', '风机', '吊装', '升压站'],
      textStyle: { color: '#6b7a99', fontSize: 11 },
      top: 0, right: 0, itemWidth: 12, itemHeight: 8,
    },
    xAxis: {
      type: 'category', data: months,
      axisLabel: { color: '#6b7a99', fontSize: 10 },
      axisLine: { lineStyle: { color: 'rgba(0,0,0,0.1)' } },
      axisTick: { show: false },
    },
    yAxis: {
      type: 'value', min: 0, max: 100,
      axisLabel: { color: '#6b7a99', fontSize: 10, formatter: '{value}%' },
      axisLine: { lineStyle: { color: 'rgba(0,0,0,0.1)' } },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: 'rgba(0,0,0,0.06)' } },
    },
    series: [
      { name: '道路',   type: 'line', smooth: true, symbol: 'none', data: trend.monthlyData.map(d => d.roadProgress),       lineStyle: { color: COLORS.road,       width: 2 }, itemStyle: { color: COLORS.road } },
      { name: '风机',   type: 'line', smooth: true, symbol: 'none', data: trend.monthlyData.map(d => d.turbineProgress),    lineStyle: { color: COLORS.turbine,    width: 2 }, itemStyle: { color: COLORS.turbine } },
      { name: '吊装',   type: 'line', smooth: true, symbol: 'none', data: trend.monthlyData.map(d => d.hoistProgress),      lineStyle: { color: COLORS.hoist,      width: 2 }, itemStyle: { color: COLORS.hoist } },
      { name: '升压站', type: 'line', smooth: true, symbol: 'none', data: trend.monthlyData.map(d => d.substationProgress), lineStyle: { color: COLORS.substation, width: 2 }, itemStyle: { color: COLORS.substation } },
    ]
  })
}

const handleResize = () => chart?.resize()

watch(() => props.progressTrend, val => { if (val) initChart(val) }, { immediate: true })

onMounted(() => {
  window.addEventListener('resize', handleResize)
  if (props.progressTrend) initChart(props.progressTrend)
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  chart?.dispose()
  chart = null
})
</script>

<template>
  <div class="card">
    <div class="card-title">项目施工进度</div>
    <div ref="chartRef" class="chart-body"></div>
    <div v-if="!progressTrend" class="empty">暂无数据</div>
  </div>
</template>

<style scoped>
.card {
  background: rgba(255,255,255,0.88);
  border-radius: 10px;
  padding: 14px 16px 10px;
  box-shadow: 0 2px 16px rgba(0,0,0,0.08);
  backdrop-filter: blur(8px);
  color: #1a2035;
  display: flex;
  flex-direction: column;
  height: 100%;
  box-sizing: border-box;
}
.card-title {
  font-size: 13px;
  font-weight: 700;
  color: #1a2035;
  margin-bottom: 8px;
  padding-bottom: 7px;
  border-bottom: 2px solid #266FFF;
  flex-shrink: 0;
}
.chart-body { flex: 1; min-height: 0; width: 100%; }
.empty { flex: 1; display: flex; align-items: center; justify-content: center; color: #9aa3b5; font-size: 12px; }
</style>
