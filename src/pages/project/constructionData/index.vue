<template>
    <div class="construction-data-page">
        <!-- 天地图打底 -->
        <TdMap
            class="page-map"
            map-type="satellite"
            height="100%"
        />

        <!-- 左侧面板 -->
        <div
            class="form-panel"
            :class="{ collapsed: isCollapsed }"
        >
            <button class="collapse-btn" @click="toggleCollapse">
                <el-icon>
                    <ArrowLeft v-if="!isCollapsed" />
                    <ArrowRight v-else />
                </el-icon>
            </button>

            <template v-if="!isCollapsed">
                <!-- 面包屑 -->
                <div class="breadcrumb">
                    <span class="breadcrumb-link" @click="goProjectManage">项目管理</span>
                    <span class="separator">/</span>
                    <span>{{ projectName }}</span>
                </div>

                <div class="panel-body">
                    <h2 class="page-title">施工数据</h2>

                    <!-- 步骤色块 -->
                    <div class="step-tabs">
                        <div
                            v-for="tab in tabList"
                            :key="tab.key"
                            class="step-tab"
                            :class="{ active: activeTab === tab.key }"
                            @click="switchTab(tab.key)"
                        >
                            {{ tab.label }}
                        </div>
                    </div>

                    <!-- 说明 -->
                    <div class="tip-text">
                        说明：将数据存放至对应的文件目录中。扫描工序及文件格式说明，详见
                        <span class="tip-link" @click="handleViewRequirement">扫描数据要求</span>。
                    </div>

                    <!-- 数据分组 -->
                    <div class="group-list">
                        <div
                            v-for="group in currentGroups"
                            :key="group.title"
                            class="data-group"
                        >
                            <h3 class="group-title">{{ group.title }}</h3>
                            <div
                                v-for="item in group.items"
                                :key="item.key"
                                class="data-row"
                            >
                                <span class="data-name">
                                    {{ item.label }}
                                    <el-icon
                                        class="status-icon"
                                        :class="{ active: getState(item.key).hasData }"
                                    >
                                        <CircleCheckFilled />
                                    </el-icon>
                                </span>
                                <span class="data-path" :title="getState(item.key).path">
                                    {{ getState(item.key).path || '—' }}
                                </span>
                                <span
                                    class="data-info"
                                    :class="{ warn: !getState(item.key).hasData && !getState(item.key).loading }"
                                >
                                    <template v-if="getState(item.key).loading">加载中…</template>
                                    <template v-else-if="getState(item.key).hasData">
                                        共有 {{ getState(item.key).count }} 个数据，文件大小 {{ getState(item.key).size }}
                                    </template>
                                    <template v-else>未检测到数据</template>
                                </span>
                                <el-icon
                                    class="refresh-icon"
                                    :class="{ spinning: getState(item.key).loading }"
                                    @click="handleRefresh(item.key)"
                                >
                                    <Refresh />
                                </el-icon>
                            </div>
                        </div>
                    </div>
                </div>
            </template>
        </div>
    </div>
</template>

<script setup>
import { ref, reactive, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
    Refresh,
    CircleCheckFilled,
    ArrowLeft,
    ArrowRight
} from '@element-plus/icons-vue'
import TdMap from '@/pages/tdMap/index.vue'
// import { getConstructionData } from '@/api/modules/project'  // 👈 改成你实际接口

defineOptions({ name: 'constructionData' })

const route = useRoute()
const router = useRouter()
const projectId = route.query.projectId
const projectName = route.query.projectName || '项目'

const isCollapsed = ref(false)
const activeTab = ref('raw')

const toggleCollapse = () => {
    isCollapsed.value = !isCollapsed.value
}

// ============ 配置驱动 ============
const tabList = Object.freeze([
    { key: 'raw',      label: '原始数据' },
    { key: 'progress', label: '进度数据' },
    { key: 'finished', label: '完工数据' }
])

const tabGroupsMap = Object.freeze({
    raw: [
        {
            title: '原始地貌数据',
            items: [
                { key: 'raw.terrain.pointCloud', label: '点云数据' },
                { key: 'raw.terrain.oblique',    label: '倾斜摄影数据' }
            ]
        }
    ],
    progress: [
        { title: '道路数据',     items: [{ key: 'progress.road.pointCloud',       label: '点云数据' }] },
        { title: '风机基础',     items: [{ key: 'progress.fanBase.pointCloud',    label: '点云数据' }] },
        { title: '吊装平台数据', items: [{ key: 'progress.platform.pointCloud',   label: '点云数据' }] },
        { title: '升压站数据',   items: [{ key: 'progress.substation.pointCloud', label: '点云数据' }] }
    ],
    finished: [
        {
            title: '道路',
            items: [
                { key: 'finished.road.pointCloud', label: '点云数据' },
                { key: 'finished.road.oblique',    label: '倾斜摄影数据' }
            ]
        },
        {
            title: '风机',
            items: [
                { key: 'finished.fan.pointCloud', label: '点云数据' },
                { key: 'finished.fan.oblique',    label: '倾斜摄影数据' }
            ]
        },
        {
            title: '升压站',
            items: [
                { key: 'finished.substation.pointCloud', label: '点云数据' },
                { key: 'finished.substation.oblique',    label: '倾斜摄影数据' }
            ]
        }
    ]
})

const currentGroups = computed(() => tabGroupsMap[activeTab.value] || [])

// ============ 扁平状态 map ============
const dataMap = reactive({})

const getState = (key) => {
    if (!dataMap[key]) {
        dataMap[key] = {
            path: '',
            count: 0,
            size: '',
            hasData: false,
            loading: false,
            loaded: false
        }
    }
    return dataMap[key]
}

const loadItem = async (key, force = false) => {
    const state = getState(key)
    if (state.loading) return
    if (state.loaded && !force) return

    state.loading = true
    // try {
    //     const res = await getConstructionData({ projectId, dataKey: key })
    //     if (res.code === 200) {
    //         const d = res.data || {}
    //         state.path    = d.path  || ''
    //         state.count   = d.count || 0
    //         state.size    = d.size  || ''
    //         state.hasData = !!d.count
    //     }
    //     state.loaded = true
    // } catch (e) {
    //     ElMessage.error('数据加载失败')
    // } finally {
    //     state.loading = false
    // }
}

const handleRefresh = (key) => loadItem(key, true)

const loadCurrentTab = () => {
    currentGroups.value.forEach(group => {
        group.items.forEach(item => loadItem(item.key))
    })
}

const switchTab = (key) => {
    if (activeTab.value === key) return
    activeTab.value = key
}

watch(activeTab, loadCurrentTab, { immediate: true })

const goProjectManage = () => router.push('/projectManage')
const handleViewRequirement = () => {
    window.open('/yn/docs/scan-requirement.pdf', '_blank')
}
</script>

<style scoped>
/* ============ 整体：地图打底 ============ */
.construction-data-page {
    position: relative;
    width: 100%;
    height: calc(100vh - 80px);
    overflow: hidden;
    background: #f5f7fb;
}

.page-map {
    position: absolute;
    inset: 0;
    z-index: 1;
    width: 100%;
    height: 100%;
}

/* ============ 左侧面板 ============ */
.form-panel {
    position: absolute;
    left: 0;
    top: 0;
    z-index: 20;
    width: 50%;
    height: 100%;
    background: rgba(255, 255, 255, 0.96);
    box-shadow: 4px 0 18px rgba(0, 0, 0, 0.14);
    transition: transform 0.25s ease;
    box-sizing: border-box;
    overflow-y: auto;
}

.form-panel.collapsed {
    transform: translateX(-100%);
}

.collapse-btn {
    position: absolute;
    right: -28px;
    top: 50%;
    z-index: 30;
    width: 28px;
    height: 56px;
    border: none;
    border-radius: 0 28px 28px 0;
    background: #ffffff;
    color: #409eff;
    box-shadow: 4px 0 12px rgba(0, 0, 0, 0.14);
    cursor: pointer;
    transform: translateY(-50%);
}

/* ============ 面包屑 ============ */
.breadcrumb {
    height: 52px;
    padding: 0 28px;
    display: flex;
    align-items: center;
    font-size: 14px;
    color: #606266;
    box-sizing: border-box;
}

.breadcrumb-link {
    color: #acacac;
    cursor: pointer;
}
.breadcrumb-link:hover { color: #303133; }

.separator {
    margin: 0 8px;
    color: #c0c4cc;
}

/* ============ 面板内容 ============ */
.panel-body {
    width: 88%;
    max-width: 720px;
    margin: 8px auto 36px;
}

.page-title {
    margin: 0 0 18px;
    font-size: 22px;
    font-weight: 600;
    color: #303133;
    text-align: center;
}

/* ============ 步骤色块 ============ */
.step-tabs {
    display: flex;
    gap: 12px;
    margin-bottom: 14px;
}
.step-tab {
    flex: 1;
    height: 60px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 15px;
    font-weight: 500;
    color: #4a4a4a;
    background: #e9ecef;
    border-radius: 6px;
    cursor: pointer;
    transition: background-color 0.2s, color 0.2s;
    user-select: none;
}
.step-tab.active {
    background: #2776ff;
    color: #ffffff;
}

/* ============ 说明 ============ */
.tip-text {
    margin-bottom: 16px;
    font-size: 13px;
    color: #909399;
    line-height: 1.6;
}
.tip-link {
    color: #2776ff;
    cursor: pointer;
}
.tip-link:hover { text-decoration: underline; }

/* ============ 分组 ============ */
.group-list {
    display: flex;
    flex-direction: column;
    gap: 16px;
}
.data-group {
    background: #ffffff;
    border-radius: 6px;
    padding: 14px 18px;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}

/* 小标题 + 黑色竖杠 */
.group-title {
    position: relative;
    margin: 0 0 12px;
    padding-left: 10px;
    font-size: 15px;
    font-weight: 600;
    color: #303133;
}
.group-title::before {
    content: '';
    position: absolute;
    left: 0;
    top: 50%;
    transform: translateY(-50%);
    width: 3px;
    height: 14px;
    background: #303133;
    border-radius: 2px;
}

/* ============ 数据行 ============ */
.data-row {
    display: grid;
    grid-template-columns: 160px 1fr auto 28px;
    align-items: center;
    gap: 14px;
    height: 44px;
    padding: 0 14px;
    background: #f5f6f8;
    border-radius: 4px;
}
.data-row + .data-row { margin-top: 8px; }

.data-name {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 14px;
    color: #303133;
}

.status-icon {
    font-size: 16px;
    color: #c0c4cc;
    transition: color 0.2s;
}
.status-icon.active { color: #67c23a; }

.data-path {
    font-size: 13px;
    color: #606266;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.data-info {
    font-size: 13px;
    color: #606266;
    white-space: nowrap;
}
.data-info.warn { color: #e6a23c; }

.refresh-icon {
    font-size: 16px;
    color: #606266;
    cursor: pointer;
    transition: color 0.2s;
}
.refresh-icon:hover { color: #2776ff; }
.refresh-icon.spinning { animation: spin 1s linear infinite; }

@keyframes spin {
    from { transform: rotate(0deg); }
    to   { transform: rotate(360deg); }
}
</style>