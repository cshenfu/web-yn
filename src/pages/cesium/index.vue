<script setup>
import { onMounted, onBeforeUnmount, shallowRef, ref, computed, reactive, watch, nextTick } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { Close } from '@element-plus/icons-vue'
import { getAllViewDataById } from '@/api/modules/pointcloud'

// ── 子组件（与本文件同目录下的 components/ 文件夹）──────────────
import EarthworkStatsCard       from './components/EarthworkStatsCard.vue'
import ConstructionOverviewCard from './components/ConstructionOverviewCard.vue'
import ProgressTrendCard        from './components/ProgressTrendCard.vue'
import RoadComparisonCard       from './components/RoadComparisonCard.vue'
import TurbineHoistCard         from './components/TurbineHoistCard.vue'
import SubstationCard           from './components/SubstationCard.vue'

const Cesium = window.Cesium
const router = useRouter()
const route  = useRoute()

defineOptions({ name: 'cesiumPage' })

// ============ Ion Token ============
Cesium.Ion.defaultAccessToken =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiI1MjM0ZmUyZC1kYzdhLTRjYzEtYWRmYS0zNjk4YWJmMWIyODkiLCJpZCI6Mzg5NTY5LCJpYXQiOjE3NzA4MDgxODJ9.emdKJ6Weabv1v7Uitqb3-Ge-nMVQLCkAH62gjFAikww'

// ============ 常量 ============
const TERRAIN_URL = 'http://172.16.12.155:9821/tiles/dem/'
const MODEL_URI   = '/models/fengche.gltf'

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

// ============ Tab & 地图模式 ============
const activeTab = ref('summary')   // 'summary' | 'progress'，默认数据概要
const mapMode   = ref('3D')        // '2D' | '3D'

// ============ 图层开关（施工进度 tab 抽屉）============
const LAYERS = [
    { key: 'area',       label: '场区范围' },
    { key: 'turbine',    label: '风机'     },
    { key: 'hoist',      label: '吊装平台' },
    { key: 'substation', label: '升压站'   },
    { key: 'road',       label: '道路'     },
]
const layerVisible = reactive({
    area: true, turbine: true, hoist: true, substation: true, road: true
})

// ============ 数据总览接口 ============
const overviewData    = ref(null)
const overviewLoading = ref(false)

const fetchOverviewData = async () => {
    if (!projectId) return
    overviewLoading.value = true
    try {
        const res = await getAllViewDataById(projectId)
        if (res.code === 200) overviewData.value = res.data
        else console.warn('数据总览接口异常：', res.msg)
    } catch (e) {
        console.error('数据总览请求失败：', e)
    } finally {
        overviewLoading.value = false
    }
}

// ============ 时间信息（从数据末尾 yearMonth 派生）============
const dataAsOfTime = computed(() => {
    const arr = overviewData.value?.earthworkStats?.monthlyData
    return arr?.length ? arr[arr.length - 1].yearMonth : '-'
})
const latestStatsTime = computed(() => {
    const arr = overviewData.value?.progressTrend?.monthlyData
    return arr?.length ? arr[arr.length - 1].yearMonth : '-'
})

// ============ 施工进度表格行 ============
const progressTableRows = computed(() => {
    const co = overviewData.value?.constructionOverview
    return [
        { key: 'road',    label: '道路',    color: '#266FFF', pct: co?.road?.progressPercent          ?? 0, startDate: '-', endDate: '-' },
        { key: 'turbine', label: '风机基础', color: '#00C896', pct: co?.turbine?.progressPercent       ?? 0, startDate: '-', endDate: '-' },
        { key: 'hoist',   label: '吊装平台', color: '#FF9F43', pct: co?.hoistPlatform?.progressPercent ?? 0, startDate: '-', endDate: '-' },
    ]
})

// ============ Viewer 初始化 ============
const viewerRef = shallowRef(null)
let clickHandler = null
let lastSelected = null
const selectedWindmill = ref(null)

const createViewer = () => {
    // 注意：去掉 scene3DOnly: true，以支持 2D/3D 切换
    const viewer = new Cesium.Viewer('cesiumContainer', {
        infoBox: false, selectionIndicator: false, timeline: false,
        animation: false, baseLayerPicker: false, sceneModePicker: false,
        homeButton: false, geocoder: false, fullscreenButton: false,
        navigationHelpButton: false, shouldAnimate: false,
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
    entity.model.color            = on ? Cesium.Color.fromCssColorString('#00bfff') : Cesium.Color.WHITE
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

// ============ 2D / 3D 切换 ============
const switchMapMode = (mode) => {
    if (mapMode.value === mode) return
    mapMode.value = mode
    const viewer = viewerRef.value
    if (!viewer) return
    if (mode === '2D') {
        viewer.scene.morphTo2D(1)
    } else {
        viewer.scene.morphTo3D(1)
        // 恢复默认视角
        setTimeout(() => viewer.camera.flyTo(DEFAULT_CAMERA), 1100)
    }
    viewer.scene.requestRender()
}

// ============ 风机面板 ============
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
        query: { projectId, projectName, windmillId: a.id, windmillName: a.name, lng: a.lng, lat: a.lat }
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

    await Promise.all([loadTerrain(viewer), fetchOverviewData()])
})

onBeforeUnmount(() => {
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
    <!-- ① Cesium 地图容器 -->
    <div id="cesiumContainer" class="cesium-container"></div>

    <!-- ② 顶部控制栏（Tab + 时间信息 + 2D/3D）-->
    <div class="top-bar">
        <!-- 左侧：主 Tab -->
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

        <!-- 右侧：时间信息 + 2D/3D Tab -->
        <div class="top-right">
            <div class="time-info">
                <span>计算数据截至时间：{{ dataAsOfTime }}</span>
                <span>最新统计数据时间：{{ latestStatsTime }}</span>
            </div>
            <div class="view-tabs">
                <button
                    :class="['view-btn', mapMode === '2D' ? 'view-btn--active' : '']"
                    @click="switchMapMode('2D')"
                >2D</button>
                <button
                    :class="['view-btn', mapMode === '3D' ? 'view-btn--active' : '']"
                    @click="switchMapMode('3D')"
                >3D</button>
            </div>
        </div>
    </div>

    <!-- ③ 加载中提示 -->
    <div v-if="overviewLoading" class="hud-loading">
        <div class="hud-loading-inner">
            <div class="hud-spinner"></div>
            <span>数据加载中…</span>
        </div>
    </div>

    <!-- ④ 数据概要 Tab：6 张白色半透明卡片（3+3 布局）-->
    <transition name="fade">
        <div v-if="activeTab === 'summary' && !overviewLoading" class="summary-overlay">
            <div class="card-grid">
                <EarthworkStatsCard       :earthwork-stats="overviewData?.earthworkStats" />
                <ConstructionOverviewCard :construction-overview="overviewData?.constructionOverview" />
                <ProgressTrendCard        :progress-trend="overviewData?.progressTrend" />
                <RoadComparisonCard       :road-comparison="overviewData?.roadComparison" />
                <TurbineHoistCard         :turbine-hoist-comparison="overviewData?.turbineHoistComparison" />
                <SubstationCard           :substation-comparison="overviewData?.substationComparison" />
            </div>
        </div>
    </transition>

    <!-- ⑤ 施工进度 Tab：左侧抽屉 + 底部进度表格 -->
    <transition name="fade">
        <div v-if="activeTab === 'progress'" class="progress-overlay">

            <!-- 左侧竖向图层抽屉 -->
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

            <!-- 底部进度表格 -->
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

    <!-- ⑥ 右侧风机信息面板 -->
    <transition name="panel-slide">
        <aside v-if="selectedWindmill" class="info-panel">
            <header class="info-header">
                <h3 class="info-title">{{ selectedWindmill.name }}</h3>
                <el-icon class="info-close" @click="closePanel"><Close /></el-icon>
            </header>
            <div class="info-body">
                <div class="info-row"><span class="info-label">编号</span>    <span class="info-value">{{ selectedWindmill.code }}</span></div>
                <div class="info-row"><span class="info-label">位置</span>    <span class="info-value">{{ selectedWindmill.address }}</span></div>
                <div class="info-row"><span class="info-label">功率</span>    <span class="info-value">{{ selectedWindmill.power }}</span></div>
                <div class="info-row"><span class="info-label">状态</span>    <span class="info-value status-ok">{{ selectedWindmill.status }}</span></div>
                <div class="info-row"><span class="info-label">厂家</span>    <span class="info-value">{{ selectedWindmill.manufacturer }}</span></div>
                <div class="info-row"><span class="info-label">建档时间</span><span class="info-value">{{ selectedWindmill.createTime }}</span></div>
            </div>
            <footer class="info-footer">
                <el-button type="primary" class="detail-btn" @click="handleViewDetail">查看详情</el-button>
            </footer>
        </aside>
    </transition>
</template>

<style scoped>
/* ── Cesium 容器 ─────────────────────────────────────────── */
.cesium-container {
    position: absolute;
    inset: 0;
}

/* ── 顶部控制栏 ───────────────────────────────────────────── */
.top-bar {
    position: fixed;
    top: var(--vis-header-height, 56px);
    left: 0;
    right: 0;
    height: 48px;
    z-index: 600;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 16px;
    pointer-events: none;
}

/* 主 Tab（左侧）*/
.main-tabs {
    display: flex;
    gap: 0;
    pointer-events: auto;
    border-radius: 6px;
    overflow: hidden;
    box-shadow: 0 2px 8px rgba(0,0,0,0.15);
}
.tab-btn {
    padding: 0 20px;
    height: 36px;
    font-size: 13px;
    font-weight: 600;
    border: 1.5px solid #266FFF;
    cursor: pointer;
    transition: background 0.18s, color 0.18s;
    /* 未选中：白底蓝字 */
    background: #fff;
    color: #266FFF;
}
.tab-btn:first-child { border-right: none; border-radius: 6px 0 0 6px; }
.tab-btn:last-child  { border-left: none;  border-radius: 0 6px 6px 0; }
.tab-btn--active {
    /* 选中：蓝底白字 */
    background: #266FFF;
    color: #fff;
}

/* 右侧区域 */
.top-right {
    display: flex;
    align-items: center;
    gap: 16px;
    pointer-events: auto;
}

/* 时间信息（黑色文字）*/
.time-info {
    display: flex;
    flex-direction: column;
    gap: 1px;
    font-size: 11px;
    color: #1a2035;
    line-height: 1.4;
    font-weight: 500;
    text-shadow: 0 1px 3px rgba(255,255,255,0.8);
}

/* 2D / 3D Tab */
.view-tabs {
    display: flex;
    gap: 0;
    border-radius: 6px;
    overflow: hidden;
    box-shadow: 0 2px 8px rgba(0,0,0,0.15);
}
.view-btn {
    padding: 0 16px;
    height: 32px;
    font-size: 12px;
    font-weight: 700;
    border: 1.5px solid #266FFF;
    cursor: pointer;
    transition: background 0.18s, color 0.18s;
    background: #fff;
    color: #266FFF;
}
.view-btn:first-child { border-right: none; border-radius: 6px 0 0 6px; }
.view-btn:last-child  { border-left: none;  border-radius: 0 6px 6px 0; }
.view-btn--active {
    background: #266FFF;
    color: #fff;
}

/* ── 加载中 ───────────────────────────────────────────────── */
.hud-loading {
    position: fixed;
    inset: calc(var(--vis-header-height, 56px) + 48px) 0 0 0;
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
    width: 18px; height: 18px;
    border: 2px solid rgba(255,255,255,0.2);
    border-top-color: #266FFF;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* ── 数据概要覆盖层 ───────────────────────────────────────── */
.summary-overlay {
    position: fixed;
    top: calc(var(--vis-header-height, 56px) + 48px);
    left: 0;
    right: 0;
    bottom: 0;
    padding: 10px 14px;
    box-sizing: border-box;
    pointer-events: none;
    z-index: 500;
}
.card-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    grid-template-rows: repeat(2, 1fr);
    gap: 10px;
    height: 100%;
    pointer-events: auto;
}

/* ── 施工进度覆盖层 ───────────────────────────────────────── */
.progress-overlay {
    position: fixed;
    top: calc(var(--vis-header-height, 56px) + 48px);
    left: 0;
    right: 0;
    bottom: 0;
    pointer-events: none;
    z-index: 500;
}

/* 左侧竖向图层抽屉 */
.layer-drawer {
    position: absolute;
    top: 10px;
    left: 14px;
    width: 104px;
    background: rgba(255,255,255,0.88);
    border-radius: 10px;
    padding: 10px 0 8px;
    box-shadow: 0 2px 16px rgba(0,0,0,0.1);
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
    border-bottom: 1px solid rgba(0,0,0,0.08);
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
.layer-item:hover { background: rgba(38,111,255,0.08); }
.layer-item--on  { color: #266FFF; }
.layer-item--off { color: #9aa3b5; }
.layer-dot {
    width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0;
    transition: background 0.15s;
}
.layer-item--on  .layer-dot { background: #266FFF; }
.layer-item--off .layer-dot { background: #c5cad6; }

/* 底部进度表格 */
.progress-table-wrap {
    position: absolute;
    left: 14px;
    right: 14px;
    bottom: 14px;
    pointer-events: auto;
    background: rgba(255,255,255,0.82);
    border-radius: 10px;
    box-shadow: 0 2px 16px rgba(0,0,0,0.1);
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
    background: rgba(0,0,0,0.04);
    border-bottom: 1px solid rgba(0,0,0,0.08);
}
.progress-table td {
    padding: 10px 16px;
    color: #1a2035;
    font-weight: 500;
    border-bottom: 1px solid rgba(0,0,0,0.05);
}
.progress-table tbody tr:last-child td { border-bottom: none; }
.progress-table tbody tr:hover td { background: rgba(38,111,255,0.04); }
.tbl-progress-cell {
    display: flex;
    align-items: center;
    gap: 10px;
}
.tbl-bar-track {
    flex: 1;
    height: 6px;
    background: rgba(0,0,0,0.08);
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

/* ── 过渡动画 ─────────────────────────────────────────────── */
.fade-enter-active, .fade-leave-active { transition: opacity 0.2s; }
.fade-enter-from,  .fade-leave-to      { opacity: 0; }

/* ── 右侧风机信息面板 ─────────────────────────────────────── */
.info-panel {
    position: fixed;
    right: 20px;
    top: 50%;
    transform: translateY(-50%);
    z-index: 700;
    width: 260px;
    background: rgba(255,255,255,0.95);
    border-radius: 10px;
    box-shadow: 0 4px 24px rgba(0,0,0,0.18);
    backdrop-filter: blur(12px);
    overflow: hidden;
    display: flex;
    flex-direction: column;
}
.info-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 16px 10px;
    border-bottom: 1px solid rgba(0,0,0,0.08);
}
.info-title {
    margin: 0;
    font-size: 15px;
    font-weight: 700;
    color: #1a2035;
}
.info-close {
    cursor: pointer;
    color: #9aa3b5;
    font-size: 18px;
    transition: color 0.15s;
}
.info-close:hover { color: #266FFF; }
.info-body {
    padding: 10px 16px;
    display: flex;
    flex-direction: column;
    gap: 7px;
}
.info-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 13px;
}
.info-label { color: #6b7a99; }
.info-value { color: #1a2035; font-weight: 500; }
.status-ok  { color: #00C896; font-weight: 600; }
.info-footer {
    padding: 10px 16px 14px;
    border-top: 1px solid rgba(0,0,0,0.06);
}
.detail-btn { width: 100%; }

.panel-slide-enter-active, .panel-slide-leave-active { transition: transform 0.25s ease, opacity 0.25s; }
.panel-slide-enter-from, .panel-slide-leave-to { transform: translateX(30px) translateY(-50%); opacity: 0; }
</style>
