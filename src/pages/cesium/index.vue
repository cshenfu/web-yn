<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { getAllViewDataById } from '@/api/modules/pointcloud'

import EarthworkStatsCard from './components/EarthworkStatsCard.vue'
import ConstructionOverviewCard from './components/ConstructionOverviewCard.vue'
import ProgressTrendCard from './components/ProgressTrendCard.vue'
import RoadComparisonCard from './components/RoadComparisonCard.vue'
import TurbineHoistCard from './components/TurbineHoistCard.vue'
import SubstationCard from './components/SubstationCard.vue'

defineOptions({ name: 'cesiumPage' })

const route = useRoute()

const activeTab = ref('summary')
const overviewData = ref(null)
const overviewLoading = ref(false)

const LAYERS = [
  { key: 'area', label: '场区范围' },
  { key: 'turbine', label: '风机' },
  { key: 'hoist', label: '吊装平台' },
  { key: 'substation', label: '升压站' },
  { key: 'road', label: '道路' },
]
const layerVisible = reactive({
  area: true,
  turbine: true,
  hoist: true,
  substation: true,
  road: true,
})

const projectId = computed(() => String(route.query.projectId || ''))

const dataAsOfTime = computed(() => {
  const monthly = overviewData.value?.earthworkStats?.monthlyData
  return monthly?.length ? monthly[monthly.length - 1].yearMonth : '-'
})

const latestStatsTime = computed(() => {
  const monthly = overviewData.value?.progressTrend?.monthlyData
  return monthly?.length ? monthly[monthly.length - 1].yearMonth : '-'
})

const progressTableRows = computed(() => buildProgressRows(overviewData.value))

/**
 * 拉取数据总览面板数据。不创建、不销毁、不操作地图。
 *
 * @returns {Promise<void>}
 */
async function fetchOverviewData() {
  if (!projectId.value) return
  overviewLoading.value = true
  try {
    const res = await getAllViewDataById(projectId.value)
    if (res.code === 200) overviewData.value = res.data
    else console.warn('数据总览接口异常：', res.msg)
  } catch (error) {
    console.error('数据总览请求失败：', error)
  } finally {
    overviewLoading.value = false
  }
}

/**
 * 把施工总览进度转成底部表格行。
 *
 * @param {object|null|undefined} data - 数据总览接口 data
 * @returns {Array<object>} 表格行
 */
function buildProgressRows(data) {
  const overview = data?.constructionOverview
  return [
    buildProgressRow('road', '道路', '#266FFF', overview?.road?.progressPercent),
    buildProgressRow('turbine', '风机基础', '#00C896', overview?.turbine?.progressPercent),
    buildProgressRow('hoist', '吊装平台', '#FF9F43', overview?.hoistPlatform?.progressPercent),
  ]
}

/**
 * 组装一行施工进度。
 *
 * @param {string} key - 行标识
 * @param {string} label - 工程名称
 * @param {string} color - 进度条颜色
 * @param {number|null|undefined} percent - 进度百分比
 * @returns {object} 表格行
 */
function buildProgressRow(key, label, color, percent) {
  return {
    key,
    label,
    color,
    pct: percent ?? 0,
    startDate: '-',
    endDate: '-',
  }
}

onMounted(() => {
  fetchOverviewData()
})
</script>

<template>
  <div class="data-overview">
    <div class="top-bar">
      <div class="main-tabs">
        <button
          :class="['tab-btn', activeTab === 'progress' ? 'tab-btn--active' : '']"
          @click="activeTab = 'progress'"
        >施工进度</button>
        <button
          :class="['tab-btn', activeTab === 'summary' ? 'tab-btn--active' : '']"
          @click="activeTab = 'summary'"
        >数据概要</button>
      </div>

      <div class="top-right">
        <div class="time-info">
          <span>计算数据截至时间：{{ dataAsOfTime }}</span>
          <span>最新统计数据时间：{{ latestStatsTime }}</span>
        </div>
      </div>
    </div>

    <div v-if="overviewLoading" class="hud-loading">
      <div class="hud-loading-inner">
        <div class="hud-spinner"></div>
        <span>数据加载中…</span>
      </div>
    </div>

    <transition name="fade">
      <div v-if="activeTab === 'summary' && !overviewLoading" class="summary-overlay">
        <div class="card-grid">
          <EarthworkStatsCard :earthwork-stats="overviewData?.earthworkStats" />
          <ConstructionOverviewCard
            :construction-overview="overviewData?.constructionOverview"
          />
          <ProgressTrendCard :progress-trend="overviewData?.progressTrend" />
          <RoadComparisonCard :road-comparison="overviewData?.roadComparison" />
          <TurbineHoistCard
            :turbine-hoist-comparison="overviewData?.turbineHoistComparison"
          />
          <SubstationCard :substation-comparison="overviewData?.substationComparison" />
        </div>
      </div>
    </transition>

    <transition name="fade">
      <div v-if="activeTab === 'progress'" class="progress-overlay">
        <div class="layer-drawer">
          <div class="drawer-title">图层控制</div>
          <div
            v-for="layer in LAYERS"
            :key="layer.key"
            :class="['layer-item', layerVisible[layer.key] ? 'layer-item--on' : 'layer-item--off']"
            @click="layerVisible[layer.key] = !layerVisible[layer.key]"
          >
            <span class="layer-dot"></span>
            {{ layer.label }}
          </div>
        </div>

        <div class="progress-table-wrap">
          <table class="progress-table">
            <thead>
              <tr>
                <th>工程</th>
                <th>施工开始</th>
                <th>施工完成</th>
                <th>目前进度</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in progressTableRows" :key="row.key">
                <td>{{ row.label }}</td>
                <td>{{ row.startDate }}</td>
                <td>{{ row.endDate }}</td>
                <td>
                  <div class="tbl-progress-cell">
                    <div class="tbl-bar-track">
                      <div
                        class="tbl-bar-fill"
                        :style="{ width: row.pct + '%', background: row.color }"
                      ></div>
                    </div>
                    <span class="tbl-pct" :style="{ color: row.color }">{{ row.pct }}%</span>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </transition>
  </div>
</template>

<style scoped>
.data-overview {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.top-bar {
  position: fixed;
  top: calc(var(--vis-header-height, 56px) + 12px);
  left: 0;
  right: 0;
  height: 32px;
  z-index: 600;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  pointer-events: none;
}

.main-tabs {
  display: flex;
  align-items: center;
  gap: 8px;
  pointer-events: auto;
}

.tab-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 78px;
  height: 32px;
  padding: 0;
  border: 1px solid #E6E8EE;
  border-radius: 3px;
  background: #fff;
  color: #1D1D1D;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  flex-shrink: 0;
  box-sizing: border-box;
}

.tab-btn:hover { color: #0052D9; }
.tab-btn--active { color: #0052D9; }

.top-right {
  display: flex;
  align-items: center;
  gap: 16px;
  pointer-events: auto;
}

.time-info {
  display: flex;
  flex-direction: column;
  gap: 1px;
  font-size: 11px;
  color: #1a2035;
  line-height: 1.4;
  font-weight: 500;
  text-shadow: 0 1px 3px rgba(255, 255, 255, 0.8);
}

.hud-loading {
  position: fixed;
  inset: calc(var(--vis-header-height, 56px) + 52px) 0 0 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  z-index: 500;
}

.hud-loading-inner {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 24px;
  background: rgba(20, 30, 55, 0.85);
  border-radius: 8px;
  color: rgba(255, 255, 255, 0.8);
  font-size: 14px;
  backdrop-filter: blur(8px);
}

.hud-spinner {
  width: 18px;
  height: 18px;
  border: 2px solid rgba(255, 255, 255, 0.2);
  border-top-color: #266FFF;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin { to { transform: rotate(360deg); } }

.summary-overlay {
  position: fixed;
  top: calc(var(--vis-header-height, 56px) + 52px);
  left: 0;
  right: 0;
  bottom: 0;
  padding: 8px clamp(16px, 4.8vw, 93px) 24px;
  box-sizing: border-box;
  pointer-events: none;
  z-index: 500;
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-template-rows: repeat(2, minmax(0, 1fr));
  gap: 24px;
  height: 100%;
  pointer-events: auto;
}

.progress-overlay {
  position: fixed;
  top: calc(var(--vis-header-height, 56px) + 52px);
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
  z-index: 500;
}

.layer-drawer {
  position: absolute;
  top: 10px;
  left: 14px;
  width: 104px;
  background: rgba(255, 255, 255, 0.88);
  border-radius: 10px;
  padding: 10px 0 8px;
  box-shadow: 0 2px 16px rgba(0, 0, 0, 0.1);
  backdrop-filter: blur(8px);
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.drawer-title {
  font-size: 11px;
  font-weight: 700;
  color: #6b7a99;
  padding: 0 12px 6px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.08);
  margin-bottom: 2px;
  letter-spacing: 0.5px;
}

.layer-item {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 7px 12px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
  user-select: none;
  border-radius: 4px;
  margin: 0 4px;
}

.layer-item:hover { background: rgba(38, 111, 255, 0.08); }
.layer-item--on { color: #266FFF; }
.layer-item--off { color: #9aa3b5; }

.layer-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
  transition: background 0.15s;
}

.layer-item--on .layer-dot { background: #266FFF; }
.layer-item--off .layer-dot { background: #c5cad6; }

.progress-table-wrap {
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: 14px;
  pointer-events: auto;
  background: rgba(255, 255, 255, 0.82);
  border-radius: 10px;
  box-shadow: 0 2px 16px rgba(0, 0, 0, 0.1);
  backdrop-filter: blur(8px);
  overflow: hidden;
}

.progress-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}

.progress-table th {
  padding: 10px 16px;
  text-align: left;
  font-size: 11px;
  font-weight: 700;
  color: #6b7a99;
  background: rgba(0, 0, 0, 0.04);
  border-bottom: 1px solid rgba(0, 0, 0, 0.08);
}

.progress-table td {
  padding: 10px 16px;
  color: #1a2035;
  font-weight: 500;
  border-bottom: 1px solid rgba(0, 0, 0, 0.05);
}

.progress-table tbody tr:last-child td { border-bottom: none; }
.progress-table tbody tr:hover td { background: rgba(38, 111, 255, 0.04); }

.tbl-progress-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}

.tbl-bar-track {
  flex: 1;
  height: 6px;
  background: rgba(0, 0, 0, 0.08);
  border-radius: 3px;
  overflow: hidden;
}

.tbl-bar-fill {
  height: 100%;
  border-radius: 3px;
  transition: width 0.6s ease;
}

.tbl-pct {
  font-size: 12px;
  font-weight: 700;
  min-width: 36px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.fade-enter-active,
.fade-leave-active { transition: opacity 0.2s; }
.fade-enter-from,
.fade-leave-to { opacity: 0; }
</style>
