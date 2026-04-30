<script setup>
import { onMounted, onBeforeUnmount, shallowRef, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowLeft, Close } from '@element-plus/icons-vue'

const Cesium = window.Cesium
const router = useRouter()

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

// ============ 状态 ============
const viewerRef = shallowRef(null)
let clickHandler = null
let lastSelected = null

// 👇 当前选中风机的信息（驱动右侧面板）
const selectedWindmill = ref(null)

// ============ Viewer 初始化 ============
const createViewer = () => {
    const viewer = new Cesium.Viewer('cesiumContainer', {
        infoBox: false,             // 👈 关掉自带 InfoBox
        selectionIndicator: false,  // 也顺手关掉绿框选中指示
        timeline: false,
        animation: false,
        baseLayerPicker: false,
        sceneModePicker: false,
        homeButton: false,
        geocoder: false,
        fullscreenButton: false,
        navigationHelpButton: false,
        scene3DOnly: true,
        shouldAnimate: false,
        requestRenderMode: true,
        maximumRenderTimeChange: Infinity,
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

// ============ 风机模型 ============
const loadWindmillModels = (viewer, list) => {
    list.forEach(item => {
        viewer.entities.add({
            id: 'windmill_' + item.id,
            name: '风机',
            position: Cesium.Cartesian3.fromDegrees(item.lng, item.lat, 0),
            model: {
                uri: MODEL_URI,
                scale: 20,
                heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
                runAnimations: false
            },
            attr: item
        })
    })
}

// ============ 高亮 ============
const setHighlight = (entity, on) => {
    if (!entity?.model) return
    entity.model.color = on ? Cesium.Color.fromCssColorString('#00bfff') : Cesium.Color.WHITE
    entity.model.colorBlendAmount = on ? 0.8 : 0
}

// ============ 点击事件 ============
const bindModelClickEvent = (viewer) => {
    clickHandler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas)
    clickHandler.setInputAction(({ position }) => {
        const pick = viewer.scene.pick(position)

        // 取消上次高亮
        setHighlight(lastSelected, false)
        lastSelected = null

        if (Cesium.defined(pick) && pick.id?.attr && pick.id.model) {
            const entity = pick.id
            setHighlight(entity, true)
            lastSelected = entity
            selectedWindmill.value = entity.attr   // 👈 驱动 Vue 面板
        } else {
            selectedWindmill.value = null          // 点空白处关闭面板
        }
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK)
}

// ============ 面板事件 ============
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
            windmillId:   a.id,
            windmillName: a.name,
            lng:          a.lng,
            lat:          a.lat
        }
    })
}

// ============ 返回 ============
const handleBack = () => {
    if (window.history.state?.back) router.back()
    else router.push('/projectManage')
}

// ============ 生命周期 ============
onMounted(async () => {
    const viewer = createViewer()
    viewerRef.value = viewer
    window.viewer = viewer

    bindModelClickEvent(viewer)
    loadWindmillModels(viewer, windmillList)
    viewer.scene.requestRender()

    await loadTerrain(viewer)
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
    <el-container class="cesium-page">
        <el-main>
            <!-- 返回按钮 -->
            <el-button class="back-btn" type="primary" plain @click="handleBack">
                <el-icon><ArrowLeft /></el-icon>
                <span class="back-text">返回项目管理</span>
            </el-button>

            <!-- 地图容器 -->
            <div id="cesiumContainer"></div>

            <!-- 右侧信息面板 -->
            <transition name="panel-slide">
                <aside v-if="selectedWindmill" class="info-panel">
                    <header class="info-header">
                        <h3 class="info-title">{{ selectedWindmill.name }}</h3>
                        <el-icon class="info-close" @click="closePanel">
                            <Close />
                        </el-icon>
                    </header>

                    <div class="info-body">
                        <div class="info-row">
                            <span class="info-label">编号</span>
                            <span class="info-value">{{ selectedWindmill.code }}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">位置</span>
                            <span class="info-value">{{ selectedWindmill.address }}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">功率</span>
                            <span class="info-value">{{ selectedWindmill.power }}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">状态</span>
                            <span class="info-value status-ok">{{ selectedWindmill.status }}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">厂家</span>
                            <span class="info-value">{{ selectedWindmill.manufacturer }}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">建档时间</span>
                            <span class="info-value">{{ selectedWindmill.createTime }}</span>
                        </div>
                    </div>

                    <footer class="info-footer">
                        <el-button type="primary" class="detail-btn" @click="handleViewDetail">
                            查看详情
                        </el-button>
                    </footer>
                </aside>
            </transition>
        </el-main>
    </el-container>
</template>

<style scoped>
.el-container { height: 100vh; }
.el-main { padding: 0 !important; position: relative; }

#cesiumContainer {
    position: absolute;
    inset: 0;
}

/* ============ 返回按钮 ============ */
.back-btn {
    position: absolute;
    top: 20px;
    left: 20px;
    z-index: 999;
    width: 44px;
    height: 44px;
    padding: 0;
    border: 1px solid rgba(255, 255, 255, 0.35);
    border-radius: 22px;
    background: rgba(0, 0, 0, 0.42);
    color: #ffffff;
    overflow: hidden;
    backdrop-filter: blur(8px);
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
    transition: width 0.25s ease, background 0.25s ease, padding 0.25s ease;
}
.back-btn:hover {
    width: 136px;
    padding: 0 10px 0 0;
    background: rgba(0, 0, 0, 0.7);
}
.back-text {
    opacity: 0;
    width: 0;
    white-space: nowrap;
    font-size: 14px;
    line-height: 44px;
    transform: translateX(-6px);
    transition: opacity 0.2s ease, transform 0.2s ease, width 0.2s ease;
}
.back-btn:hover .back-text {
    opacity: 1;
    width: 76px;
    transform: translateX(0);
}

/* ============ 右侧信息面板 ============ */
.info-panel {
    position: absolute;
    top: 20px;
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
.info-title {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
}
.info-close {
    font-size: 18px;
    cursor: pointer;
    opacity: 0.8;
    transition: opacity 0.2s, transform 0.2s;
}
.info-close:hover {
    opacity: 1;
    transform: rotate(90deg);
}

.info-body {
    padding: 14px 18px;
    font-size: 14px;
    line-height: 1.9;
}
.info-row {
    display: flex;
    gap: 12px;
}
.info-label {
    flex: 0 0 64px;
    color: rgba(255, 255, 255, 0.6);
}
.info-value {
    flex: 1;
    color: #ffffff;
    word-break: break-all;
}
.status-ok { color: #67c23a; }

.info-footer {
    padding: 8px 16px 16px;
}
.detail-btn {
    width: 100%;
}

/* ============ 进出场动画 ============ */
.panel-slide-enter-from,
.panel-slide-leave-to {
    opacity: 0;
    transform: translateX(20px);
}
.panel-slide-enter-active,
.panel-slide-leave-active {
    transition: opacity 0.25s ease, transform 0.25s ease;
}
</style>