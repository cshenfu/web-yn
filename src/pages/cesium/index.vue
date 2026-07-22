<script setup>
import { onMounted, onBeforeUnmount, shallowRef, ref, watch, nextTick } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { Close } from '@element-plus/icons-vue'
import { getAllViewDataById } from '@/api/modules/pointcloud'
import * as echarts from 'echarts'

const Cesium = window.Cesium
const router = useRouter()
const route  = useRoute()

defineOptions({ name: 'cesiumPage' })

// ============ Ion Token ============
Cesium.Ion.defaultAccessToken =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiI1MjM0ZmUyZC1kYzdhLTRjYzEtYWRmYS0zNjk4YWJmMWIyODkiLCJpZCI6Mzg5NTY5LCJpYXQiOjE3NzA4MDgxODJ9.emdKJ6Weabv1v7Uitqb3-Ge-nMVQLCkAH62gjFAikww'

// ============ 常量 ============
const TERRAIN_URL = 'http://172.16.12.155:9821/tiles/dem/'
const MODEL_URI = '/models/fengche.gltf'

const DEFAULT_CAMERA = {
    destination: Cesium.Cartesian3.fromDegrees(103.58868034902508, 23.602723114671765, 2382.314470736449),
    orientation: {
        heading: Cesium.Math.toRadians(4.332964074534646),
        pitch:   Cesium.Math.toRadians(-17.90244929106416),
        roll:    Cesium.Math.toRadians(0.0011679285317023628)
    }
}

const windmillList = [
    { id: 1, name: '风机1号', code: 'FJ-2025-0001', lng: 103.58841, lat: 23.60753, address: '云南大黑山1号风机', power: '2.5MW', status: '正常运行', manufacturer: '金风科技', createTime: '2025-01-01' },
    { id: 2, name: '风机2号', code: 'FJ-2025-0002', lng: 103.59141, lat: 23.60953, address: '云南大黑山2号风机', power: '3.0MW', status: '正常运行', manufacturer: '金风科技', createTime: '2025-01-02' }
]

// ============ 项目参数（来自 URL query）============
const projectId   = route.query.projectId   || ''
const projectName = route.query.projectName || ''

// ============ 数据总览接口 ============
const overviewData    = ref(null)
const overviewLoading = ref(false)

const fetchOverviewData = async () => {
    if (!projectId) return
    overviewLoading.value = true
    try {
        const res = await getAllViewDataById(projectId)
        if (res.code === 200) {
            overviewData.value = res.data
        } else {
            console.warn('数据总览接口异常：', res.msg)
        }
    } catch (e) {
        console.error('数据总览请求失败：', e)
    } finally {
        overviewLoading.value = false
    }
}

// ============ 图表 ============
const earthworkChartRef = ref(null)
const progressChartRef  = ref(null)
let earthworkChart = null
let progressChart  = null

const CHART_COLORS = {
    road:      '#266FFF',
    turbine:   '#00C896',
    hoist:     '#FF9F43',
    substation:'#EE5A24',
    fill:      '#00C896',
    excavation:'#266FFF',
}

const baseAxisStyle = {
    axisLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 10 },
    axisLine:  { lineStyle: { color: 'rgba(255,255,255,0.15)' } },
    axisTick:  { show: false },
}

const initEarthworkChart = (stats) => {
    if (!earthworkChartRef.value || !stats) return
    if (earthworkChart) earthworkChart.dispose()
    earthworkChart = echarts.init(earthworkChartRef.value)

    const months     = stats.monthlyData?.map(d => d.yearMonth.slice(5)) || []
    const excavation = stats.monthlyData?.map(d =>
        +((d.roadExcavation || 0) + (d.substationExcavation || 0) + (d.turbineHoistExcavation || 0)).toFixed(0)
    ) || []
    const fill = stats.monthlyData?.map(d =>
        +((d.roadFill || 0) + (d.substationFill || 0) + (d.turbineHoistFill || 0)).toFixed(0)
    ) || []

    earthworkChart.setOption({
        backgroundColor: 'transparent',
        grid: { top: 28, right: 12, bottom: 28, left: 52, containLabel: false },
        tooltip: {
            trigger: 'axis',
            backgroundColor: 'rgba(20,30,55,0.9)',
            borderColor: 'rgba(255,255,255,0.1)',
            textStyle: { color: '#fff', fontSize: 12 },
        },
        legend: {
            data: ['挖方量', '填方量'],
            textStyle: { color: 'rgba(255,255,255,0.7)', fontSize: 11 },
            top: 0, right: 0, itemWidth: 12, itemHeight: 8,
        },
        xAxis: { type: 'category', data: months, ...baseAxisStyle },
        yAxis: {
            type: 'value',
            ...baseAxisStyle,
            splitLine: { lineStyle: { color: 'rgba(255,255,255,0.07)' } },
            axisLabel: { ...baseAxisStyle.axisLabel, formatter: v => v >= 1000 ? (v/1000).toFixed(0)+'k' : v },
        },
        series: [
            { name: '挖方量', type: 'bar', data: excavation, itemStyle: { color: CHART_COLORS.excavation, borderRadius: [2,2,0,0] }, barMaxWidth: 14 },
            { name: '填方量', type: 'bar', data: fill,       itemStyle: { color: CHART_COLORS.fill,       borderRadius: [2,2,0,0] }, barMaxWidth: 14 },
        ]
    })
}

const initProgressChart = (trend) => {
    if (!progressChartRef.value || !trend) return
    if (progressChart) progressChart.dispose()
    progressChart = echarts.init(progressChartRef.value)

    const months = trend.monthlyData?.map(d => d.yearMonth.slice(5)) || []

    progressChart.setOption({
        backgroundColor: 'transparent',
        grid: { top: 28, right: 12, bottom: 28, left: 40, containLabel: false },
        tooltip: {
            trigger: 'axis',
            backgroundColor: 'rgba(20,30,55,0.9)',
            borderColor: 'rgba(255,255,255,0.1)',
            textStyle: { color: '#fff', fontSize: 12 },
            valueFormatter: v => v != null ? v.toFixed(1) + '%' : '-'
        },
        legend: {
            data: ['道路', '风机', '吊装', '升压站'],
            textStyle: { color: 'rgba(255,255,255,0.7)', fontSize: 11 },
            top: 0, right: 0, itemWidth: 12, itemHeight: 8,
        },
        xAxis: { type: 'category', data: months, ...baseAxisStyle },
        yAxis: {
            type: 'value', min: 0, max: 100,
            ...baseAxisStyle,
            splitLine: { lineStyle: { color: 'rgba(255,255,255,0.07)' } },
            axisLabel: { ...baseAxisStyle.axisLabel, formatter: '{value}%' },
        },
        series: [
            { name: '道路',   type: 'line', smooth: true, symbol: 'none', data: trend.monthlyData?.map(d => d.roadProgress)       || [], lineStyle: { color: CHART_COLORS.road,       width: 2 }, itemStyle: { color: CHART_COLORS.road } },
            { name: '风机',   type: 'line', smooth: true, symbol: 'none', data: trend.monthlyData?.map(d => d.turbineProgress)    || [], lineStyle: { color: CHART_COLORS.turbine,    width: 2 }, itemStyle: { color: CHART_COLORS.turbine } },
            { name: '吊装',   type: 'line', smooth: true, symbol: 'none', data: trend.monthlyData?.map(d => d.hoistProgress)      || [], lineStyle: { color: CHART_COLORS.hoist,      width: 2 }, itemStyle: { color: CHART_COLORS.hoist } },
            { name: '升压站', type: 'line', smooth: true, symbol: 'none', data: trend.monthlyData?.map(d => d.substationProgress) || [], lineStyle: { color: CHART_COLORS.substation, width: 2 }, itemStyle: { color: CHART_COLORS.substation } },
        ]
    })
}

watch(overviewData, (data) => {
    if (!data) return
    nextTick(() => {
        initEarthworkChart(data.earthworkStats)
        initProgressChart(data.progressTrend)
    })
})

const handleResize = () => {
    earthworkChart?.resize()
    progressChart?.resize()
}

// ============ 工具函数 ============
const fmt  = (v, digits = 0) => v != null ? Number(v).toFixed(digits) : '-'
const fmtDev = (v) => {
    if (v == null) return { text: '-', positive: null }
    const text = (v >= 0 ? '+' : '') + Number(v).toFixed(1) + '%'
    return { text, positive: v >= 0 }
}

// ============ Viewer 初始化 ============
const viewerRef = shallowRef(null)
let clickHandler = null
let lastSelected = null
const selectedWindmill = ref(null)

const createViewer = () => {
    const viewer = new Cesium.Viewer('cesiumContainer', {
        infoBox: false, selectionIndicator: false, timeline: false,
        animation: false, baseLayerPicker: false, sceneModePicker: false,
        homeButton: false, geocoder: false, fullscreenButton: false,
        navigationHelpButton: false, scene3DOnly: true, shouldAnimate: false,
        requestRenderMode: true, maximumRenderTimeChange: Infinity,
        contextOptions: { webgl: { antialias: false } }
    })
    viewer.cesiumWidget.creditContainer.style.display = 'none'
    viewer.resolutionScale = 0.8
    viewer.scene.fxaa = false
    viewer.scene.highDynamicRange = false
    viewer.shadows = false
    viewer.scene.postProcessStages?.fxaa && (viewer.scene.postProcessStages.fxaa.enabled = false)
    viewer.scene.shadowMap && (viewer.scene.shadowMap.enabled = false)
    viewer.scene.globe.depthTestAgainstTerrain = true
    viewer.scene.sun.show = false
    viewer.scene.moon.show = false
    viewer.scene.skyBox.show = false
    viewer.scene.skyAtmosphere.show = false
    viewer.camera.flyTo(DEFAULT_CAMERA)
    return viewer
}

const loadTerrain = async (viewer) => {
    try {
        viewer.terrainProvider = await Cesium.CesiumTerrainProvider.fromUrl(TERRAIN_URL)
        viewer.scene.requestRender()
    } catch (e) {
        console.error('地形加载失败：', e)
    }
}

const loadWindmillModels = (viewer, list) => {
    list.forEach(item => {
        viewer.entities.add({
            id: 'windmill_' + item.id,
            name: '风机',
            position: Cesium.Cartesian3.fromDegrees(item.lng, item.lat, 0),
            model: {
                uri: MODEL_URI, scale: 20,
                heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
                runAnimations: false
            },
            attr: item
        })
    })
}

const setHighlight = (entity, on) => {
    if (!entity?.model) return
    entity.model.color = on ? Cesium.Color.fromCssColorString('#00bfff') : Cesium.Color.WHITE
    entity.model.colorBlendAmount = on ? 0.8 : 0
}

const bindModelClickEvent = (viewer) => {
    clickHandler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas)
    clickHandler.setInputAction(({ position }) => {
        const pick = viewer.scene.pick(position)
        setHighlight(lastSelected, false)
        lastSelected = null
        if (Cesium.defined(pick) && pick.id?.attr && pick.id.model) {
            const entity = pick.id
            setHighlight(entity, true)
            lastSelected = entity
            selectedWindmill.value = entity.attr
        } else {
            selectedWindmill.value = null
        }
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK)
}

const closePanel = () => {
    setHighlight(lastSelected, false)
    lastSelected = null
    selectedWindmill.value = null
}

const handleViewDetail = () => {
    if (!selectedWindmill.value) return
    const a = selectedWindmill.value
    router.push({
        path: '/potree',
        query: {
            projectId,
            projectName,
            windmillId:   a.id,
            windmillName: a.name,
            lng:          a.lng,
            lat:          a.lat
        }
    })
}

// ============ 生命周期 ============
onMounted(async () => {
    const viewer = createViewer()
    viewerRef.value = viewer
    window.viewer = viewer

    bindModelClickEvent(viewer)
    loadWindmillModels(viewer, windmillList)
    viewer.scene.requestRender()

    window.addEventListener('resize', handleResize)

    await Promise.all([loadTerrain(viewer), fetchOverviewData()])
})

onBeforeUnmount(() => {
    window.removeEventListener('resize', handleResize)
    earthworkChart?.dispose()
    progressChart?.dispose()
    earthworkChart = null
    progressChart  = null

    clickHandler?.destroy()
    clickHandler = null
    lastSelected = null
    selectedWindmill.value = null

    const viewer = viewerRef.value
    if (viewer && !viewer.isDestroyed()) {
        viewer.entities.removeAll()
        viewer.destroy()
    }
    viewerRef.value = null
    window.viewer = null
})
</script>

<template>
    <!-- 地图容器 -->
    <div id="cesiumContainer" class="cesium-container"></div>

    <!-- ====== 数据总览 HUD 覆盖层 ====== -->
    <!-- 加载中 -->
    <div v-if="overviewLoading" class="hud-loading">
        <div class="hud-loading-inner">
            <div class="hud-spinner"></div>
            <span>数据加载中…</span>
        </div>
    </div>

    <!-- 数据展示 -->
    <div v-if="overviewData && !overviewLoading" class="hud-overlay">

        <!-- ── 顶部：4 个施工进度 KPI 卡 ── -->
        <div class="kpi-row">
            <div
                v-for="domain in [
                    { key: 'road',          label: '道路工程',   color: '#266FFF', icon: '🛣️'  },
                    { key: 'turbine',       label: '风机基础',   color: '#00C896', icon: '💨'  },
                    { key: 'hoistPlatform', label: '吊装平台',   color: '#FF9F43', icon: '🏗️'  },
                    { key: 'substation',    label: '升压站',     color: '#EE5A24', icon: '⚡'  },
                ]"
                :key="domain.key"
                class="kpi-card"
            >
                <div class="kpi-header">
                    <span class="kpi-icon">{{ domain.icon }}</span>
                    <span class="kpi-label">{{ domain.label }}</span>
                </div>
                <div class="kpi-progress-value" :style="{ color: domain.color }">
                    {{ fmt(overviewData.constructionOverview?.[domain.key]?.progressPercent, 1) }}%
                </div>
                <div class="kpi-track">
                    <div
                        class="kpi-track-fill"
                        :style="{
                            width: (overviewData.constructionOverview?.[domain.key]?.progressPercent || 0) + '%',
                            background: domain.color
                        }"
                    ></div>
                </div>
                <div class="kpi-detail">
                    <span>已完工 {{ fmt(overviewData.constructionOverview?.[domain.key]?.completedValue, 1) }}{{ overviewData.constructionOverview?.[domain.key]?.unitDesc || '' }}</span>
                    <span>/ 共 {{ fmt(overviewData.constructionOverview?.[domain.key]?.totalValue, 1) }}{{ overviewData.constructionOverview?.[domain.key]?.unitDesc || '' }}</span>
                </div>
                <div class="kpi-sub">
                    <span class="kpi-badge in-progress">施工中 {{ overviewData.constructionOverview?.[domain.key]?.inProgressCount ?? '-' }}</span>
                    <span class="kpi-badge not-started">待启动 {{ overviewData.constructionOverview?.[domain.key]?.notStartedCount ?? '-' }}</span>
                </div>
            </div>
        </div>

        <!-- ── 中部：挖填方柱状图 + 施工进度折线图 ── -->
        <div class="chart-row">
            <div class="chart-card">
                <div class="card-title">挖填方统计（m³）</div>
                <div ref="earthworkChartRef" class="chart-body"></div>
            </div>
            <div class="chart-card">
                <div class="card-title">各域施工进度趋势</div>
                <div ref="progressChartRef" class="chart-body"></div>
            </div>
        </div>

        <!-- ── 底部：3 个对比分析卡 ── -->
        <div class="comparison-row">

            <!-- 道路对比 -->
            <div class="cmp-card">
                <div class="cmp-title" style="border-color:#266FFF">道路对比分析</div>
                <div class="cmp-row">
                    <span class="cmp-label">已完工路段</span>
                    <span class="cmp-val">{{ overviewData.roadComparison?.completedSections ?? '-' }} / {{ overviewData.roadComparison?.totalSections ?? '-' }} 段</span>
                </div>
                <div class="cmp-divider">土石方对比</div>
                <div class="cmp-row">
                    <span class="cmp-label">实际挖方</span>
                    <span class="cmp-val">{{ fmt(overviewData.roadComparison?.earthwork?.actualExcavation) }} m³</span>
                </div>
                <div class="cmp-row">
                    <span class="cmp-label">设计挖方</span>
                    <span class="cmp-val">{{ fmt(overviewData.roadComparison?.earthwork?.designExcavation) }} m³</span>
                </div>
                <div class="cmp-row">
                    <span class="cmp-label">挖方偏差率</span>
                    <span
                        class="cmp-val"
                        :class="fmtDev(overviewData.roadComparison?.earthwork?.excavationDeviationRate).positive === false ? 'dev-neg' : 'dev-pos'"
                    >{{ fmtDev(overviewData.roadComparison?.earthwork?.excavationDeviationRate).text }}</span>
                </div>
                <div class="cmp-row">
                    <span class="cmp-label">填方偏差率</span>
                    <span
                        class="cmp-val"
                        :class="fmtDev(overviewData.roadComparison?.earthwork?.fillDeviationRate).positive === false ? 'dev-neg' : 'dev-pos'"
                    >{{ fmtDev(overviewData.roadComparison?.earthwork?.fillDeviationRate).text }}</span>
                </div>
                <template v-if="overviewData.roadComparison?.pathOffsetComparison?.available">
                    <div class="cmp-divider">路径偏移</div>
                    <div class="cmp-row">
                        <span class="cmp-label">合格率</span>
                        <span class="cmp-val">{{ fmt(overviewData.roadComparison.pathOffsetComparison.qualificationRate, 1) }}%</span>
                    </div>
                    <div class="cmp-row">
                        <span class="cmp-label">偏移处数</span>
                        <span class="cmp-val">{{ overviewData.roadComparison.pathOffsetComparison.offsetCount ?? '-' }}</span>
                    </div>
                </template>
            </div>

            <!-- 风机+吊装对比 -->
            <div class="cmp-card">
                <div class="cmp-title" style="border-color:#00C896">风机基础 & 吊装平台</div>
                <div class="cmp-row">
                    <span class="cmp-label">风机完工</span>
                    <span class="cmp-val">{{ overviewData.turbineHoistComparison?.completedTurbineBases ?? '-' }} / {{ overviewData.turbineHoistComparison?.totalTurbines ?? '-' }} 台</span>
                </div>
                <div class="cmp-row">
                    <span class="cmp-label">吊装完工</span>
                    <span class="cmp-val">{{ overviewData.turbineHoistComparison?.completedPlatforms ?? '-' }} 个</span>
                </div>
                <div class="cmp-divider">风机土石方</div>
                <div class="cmp-row">
                    <span class="cmp-label">挖方偏差率</span>
                    <span
                        class="cmp-val"
                        :class="fmtDev(overviewData.turbineHoistComparison?.turbineEarthwork?.excavationDeviationRate).positive === false ? 'dev-neg' : 'dev-pos'"
                    >{{ fmtDev(overviewData.turbineHoistComparison?.turbineEarthwork?.excavationDeviationRate).text }}</span>
                </div>
                <div class="cmp-row">
                    <span class="cmp-label">填方偏差率</span>
                    <span
                        class="cmp-val"
                        :class="fmtDev(overviewData.turbineHoistComparison?.turbineEarthwork?.fillDeviationRate).positive === false ? 'dev-neg' : 'dev-pos'"
                    >{{ fmtDev(overviewData.turbineHoistComparison?.turbineEarthwork?.fillDeviationRate).text }}</span>
                </div>
                <div class="cmp-divider">吊装平台土石方</div>
                <div class="cmp-row">
                    <span class="cmp-label">挖方偏差率</span>
                    <span
                        class="cmp-val"
                        :class="fmtDev(overviewData.turbineHoistComparison?.hoistPlatformEarthwork?.excavationDeviationRate).positive === false ? 'dev-neg' : 'dev-pos'"
                    >{{ fmtDev(overviewData.turbineHoistComparison?.hoistPlatformEarthwork?.excavationDeviationRate).text }}</span>
                </div>
                <div class="cmp-row">
                    <span class="cmp-label">填方偏差率</span>
                    <span
                        class="cmp-val"
                        :class="fmtDev(overviewData.turbineHoistComparison?.hoistPlatformEarthwork?.fillDeviationRate).positive === false ? 'dev-neg' : 'dev-pos'"
                    >{{ fmtDev(overviewData.turbineHoistComparison?.hoistPlatformEarthwork?.fillDeviationRate).text }}</span>
                </div>
            </div>

            <!-- 升压站对比 -->
            <div class="cmp-card">
                <div class="cmp-title" style="border-color:#EE5A24">升压站对比分析</div>
                <div class="cmp-row">
                    <span class="cmp-label">建筑完工</span>
                    <span class="cmp-val">{{ overviewData.substationComparison?.completedBuildings ?? '-' }} / {{ overviewData.substationComparison?.totalBuildings ?? '-' }} 栋</span>
                </div>
                <div class="cmp-divider">土石方对比</div>
                <div class="cmp-row">
                    <span class="cmp-label">实际挖方</span>
                    <span class="cmp-val">{{ fmt(overviewData.substationComparison?.earthwork?.actualExcavation) }} m³</span>
                </div>
                <div class="cmp-row">
                    <span class="cmp-label">设计挖方</span>
                    <span class="cmp-val">{{ fmt(overviewData.substationComparison?.earthwork?.designExcavation) }} m³</span>
                </div>
                <div class="cmp-row">
                    <span class="cmp-label">挖方偏差率</span>
                    <span
                        class="cmp-val"
                        :class="fmtDev(overviewData.substationComparison?.earthwork?.excavationDeviationRate).positive === false ? 'dev-neg' : 'dev-pos'"
                    >{{ fmtDev(overviewData.substationComparison?.earthwork?.excavationDeviationRate).text }}</span>
                </div>
                <div class="cmp-row">
                    <span class="cmp-label">填方偏差率</span>
                    <span
                        class="cmp-val"
                        :class="fmtDev(overviewData.substationComparison?.earthwork?.fillDeviationRate).positive === false ? 'dev-neg' : 'dev-pos'"
                    >{{ fmtDev(overviewData.substationComparison?.earthwork?.fillDeviationRate).text }}</span>
                </div>
            </div>

        </div>
    </div>

    <!-- ====== 右侧风机信息面板（原有）====== -->
    <transition name="panel-slide">
        <aside v-if="selectedWindmill" class="info-panel">
            <header class="info-header">
                <h3 class="info-title">{{ selectedWindmill.name }}</h3>
                <el-icon class="info-close" @click="closePanel"><Close /></el-icon>
            </header>
            <div class="info-body">
                <div class="info-row"><span class="info-label">编号</span><span class="info-value">{{ selectedWindmill.code }}</span></div>
                <div class="info-row"><span class="info-label">位置</span><span class="info-value">{{ selectedWindmill.address }}</span></div>
                <div class="info-row"><span class="info-label">功率</span><span class="info-value">{{ selectedWindmill.power }}</span></div>
                <div class="info-row"><span class="info-label">状态</span><span class="info-value status-ok">{{ selectedWindmill.status }}</span></div>
                <div class="info-row"><span class="info-label">厂家</span><span class="info-value">{{ selectedWindmill.manufacturer }}</span></div>
                <div class="info-row"><span class="info-label">建档时间</span><span class="info-value">{{ selectedWindmill.createTime }}</span></div>
            </div>
            <footer class="info-footer">
                <el-button type="primary" class="detail-btn" @click="handleViewDetail">查看详情</el-button>
            </footer>
        </aside>
    </transition>
</template>

<style scoped>
/* ── 地图容器 ── */
.cesium-container {
    position: absolute;
    inset: 0;
}

/* ── 加载中 ── */
.hud-loading {
    position: fixed;
    inset: 72px 0 0 0;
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
    background: rgba(20,30,55,0.85);
    border-radius: 8px;
    color: rgba(255,255,255,0.8);
    font-size: 14px;
    backdrop-filter: blur(8px);
}
.hud-spinner {
    width: 18px;
    height: 18px;
    border: 2px solid rgba(255,255,255,0.2);
    border-top-color: #266FFF;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* ── HUD 覆盖层（贴 Head 底部，不遮挡 3D 中心）── */
.hud-overlay {
    position: fixed;
    left: 0;
    right: 0;
    top: 72px;
    bottom: 0;
    pointer-events: none;          /* 默认透传，让 Cesium 可交互 */
    z-index: 500;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 12px 16px;
    gap: 10px;
    box-sizing: border-box;
    overflow: hidden;
}

/* 子卡片恢复可交互 */
.kpi-row, .chart-row, .comparison-row {
    pointer-events: auto;
}

/* ── 通用玻璃卡样式 ── */
.glass-card {
    background: rgba(14, 22, 46, 0.82);
    border: 1px solid rgba(255,255,255,0.08);
    border-radius: 8px;
    backdrop-filter: blur(12px);
    box-shadow: 0 4px 20px rgba(0,0,0,0.4);
}

/* ── KPI 顶部行 ── */
.kpi-row {
    display: flex;
    gap: 10px;
}
.kpi-card {
    flex: 1;
    background: rgba(14, 22, 46, 0.82);
    border: 1px solid rgba(255,255,255,0.08);
    border-radius: 8px;
    backdrop-filter: blur(12px);
    box-shadow: 0 4px 20px rgba(0,0,0,0.4);
    padding: 10px 14px;
    min-width: 0;
}
.kpi-header {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 6px;
}
.kpi-icon { font-size: 14px; }
.kpi-label {
    font-size: 13px;
    font-weight: 600;
    color: rgba(255,255,255,0.85);
}
.kpi-progress-value {
    font-size: 24px;
    font-weight: 700;
    line-height: 1.1;
    margin-bottom: 6px;
    font-variant-numeric: tabular-nums;
}
.kpi-track {
    height: 4px;
    background: rgba(255,255,255,0.1);
    border-radius: 2px;
    overflow: hidden;
    margin-bottom: 6px;
}
.kpi-track-fill {
    height: 100%;
    border-radius: 2px;
    transition: width 0.6s ease;
}
.kpi-detail {
    font-size: 11px;
    color: rgba(255,255,255,0.5);
    margin-bottom: 4px;
}
.kpi-sub {
    display: flex;
    gap: 6px;
}
.kpi-badge {
    font-size: 10px;
    padding: 2px 6px;
    border-radius: 4px;
    font-variant-numeric: tabular-nums;
}
.kpi-badge.in-progress {
    background: rgba(38,111,255,0.2);
    color: #7EB3FF;
}
.kpi-badge.not-started {
    background: rgba(255,255,255,0.08);
    color: rgba(255,255,255,0.45);
}

/* ── 图表行 ── */
.chart-row {
    display: flex;
    gap: 10px;
    flex: 0 0 auto;
}
.chart-card {
    flex: 1;
    background: rgba(14, 22, 46, 0.82);
    border: 1px solid rgba(255,255,255,0.08);
    border-radius: 8px;
    backdrop-filter: blur(12px);
    box-shadow: 0 4px 20px rgba(0,0,0,0.4);
    padding: 10px 14px;
    min-width: 0;
}
.card-title {
    font-size: 12px;
    font-weight: 600;
    color: rgba(255,255,255,0.7);
    margin-bottom: 6px;
    letter-spacing: 0.5px;
}
.chart-body {
    height: 140px;
    width: 100%;
}

/* ── 底部对比行 ── */
.comparison-row {
    display: flex;
    gap: 10px;
}
.cmp-card {
    flex: 1;
    background: rgba(14, 22, 46, 0.82);
    border: 1px solid rgba(255,255,255,0.08);
    border-radius: 8px;
    backdrop-filter: blur(12px);
    box-shadow: 0 4px 20px rgba(0,0,0,0.4);
    padding: 10px 14px;
    min-width: 0;
}
.cmp-title {
    font-size: 12px;
    font-weight: 700;
    color: rgba(255,255,255,0.85);
    padding-bottom: 6px;
    margin-bottom: 6px;
    border-bottom: 2px solid #266FFF;
    letter-spacing: 0.5px;
}
.cmp-divider {
    font-size: 10px;
    color: rgba(255,255,255,0.4);
    margin: 5px 0 3px;
    padding-bottom: 2px;
    border-bottom: 1px solid rgba(255,255,255,0.06);
}
.cmp-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 2px 0;
}
.cmp-label {
    font-size: 11px;
    color: rgba(255,255,255,0.5);
    flex: 0 0 auto;
}
.cmp-val {
    font-size: 11px;
    color: rgba(255,255,255,0.85);
    font-variant-numeric: tabular-nums;
    text-align: right;
}
.dev-pos { color: #22C55E; }
.dev-neg { color: #EF4444; }

/* ── 右侧风机信息面板（原有）── */
.info-panel {
    position: fixed;
    top: 92px;
    right: 20px;
    z-index: 998;
    width: 320px;
    background: rgba(20, 30, 55, 0.88);
    color: #ffffff;
    border-radius: 8px;
    box-shadow: 0 6px 28px rgba(0, 0, 0, 0.35);
    backdrop-filter: blur(10px);
    overflow: hidden;
}
.info-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 16px;
    background: rgba(47, 82, 153, 0.95);
}
.info-title { margin: 0; font-size: 16px; font-weight: 600; }
.info-close {
    font-size: 18px; cursor: pointer; opacity: 0.8;
    transition: opacity 0.2s, transform 0.2s;
}
.info-close:hover { opacity: 1; transform: rotate(90deg); }
.info-body { padding: 14px 18px; font-size: 14px; line-height: 1.9; }
.info-row { display: flex; gap: 12px; }
.info-label { flex: 0 0 64px; color: rgba(255,255,255,0.6); }
.info-value { flex: 1; color: #ffffff; word-break: break-all; }
.status-ok { color: #67c23a; }
.info-footer { padding: 8px 16px 16px; }
.detail-btn { width: 100%; }

/* ── 进出场动画 ── */
.panel-slide-enter-from,
.panel-slide-leave-to   { opacity: 0; transform: translateX(20px); }
.panel-slide-enter-active,
.panel-slide-leave-active { transition: opacity 0.25s ease, transform 0.25s ease; }
</style>
