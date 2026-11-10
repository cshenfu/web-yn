<template>
  <div class="project-manage-page">
    <div v-show="heroVisible" class="hero-panel">
      <OverviewHeroPanel @start="handleStartUse" />
    </div>

    <button
      v-show="isMobile"
      type="button"
      class="mobile-project-btn"
      @click="mobileListOpen = !mobileListOpen"
    >
      项目
    </button>

    <div
      class="list-panel map-side-panel"
      :class="{
        'is-list-hidden': isCollapsed && !mobileListOpen,
        collapsed: isCollapsed && !heroVisible,
        'is-mobile-open': mobileListOpen,
      }"
    >
      <SideCollapseBtn
        v-show="!heroVisible"
        :collapsed="isCollapsed"
        @toggle="toggleCollapse"
      />

      <ProjectListPanel
        :data-list="projectList"
        :status-options="statusOptions"
        :manager-options="managerOptions"
        :search-params="searchParams"
        :selected-id="selectedId"
        :loading="loading"
        :loading-more="loadingMore"
        :has-more="hasMore"
        @search="handleSearch"
        @load-more="loadMore"
        @select="handleSelect"
        @create-project="handleCreateProject"
      />
    </div>

    <ProjectMapPopup
      :project="popupProject"
      :get-viewer="getMapViewer"
      @action="handleAction"
    />

    <LayerControlPanel
      v-if="layerActive"
      :project-id="layerProjectId"
      :active="true"
      :map="layerMapAdapter"
      :show-panel="false"
    />
  </div>
</template>

<script setup>
import { computed, onActivated, onDeactivated, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import SideCollapseBtn from '@/components/side-collapse-btn/index.vue'
import LayerControlPanel from '@/components/layerControlPanel/index.vue'
import ProjectListPanel from './components/ProjectListPanel.vue'
import OverviewHeroPanel from './components/OverviewHeroPanel.vue'
import ProjectMapPopup from './components/ProjectMapPopup.vue'
import * as api from '@/api/modules/project'
import { useSharedCesiumMap } from '@/composables/useSharedCesiumMap'
import { useProjectActions } from '@/composables/useProjectActions'
import { useMobileViewport } from '@/composables/useMobileViewport'

defineOptions({ name: 'projectOverview' })

const {
  cesiumMapRef,
  mapDataList,
  mapSelectedId,
  markerClickHandler,
  mapBlankClickHandler,
  focusProject,
  resizeMapViewSoon,
} = useSharedCesiumMap()

const loading = ref(false)
const loadingMore = ref(false)
const { isMobile } = useMobileViewport()
/** 品牌介绍是否仍在展示；进入项目列表后隐藏，收起列表时不再挡地图 */
const heroVisible = ref(!isMobile.value)
const isCollapsed = ref(true)
/** 窄屏半屏项目列表 */
const mobileListOpen = ref(false)
const isFirstActivate = ref(true)
/** 页面处于激活状态时才写回共享地图标记、挂载选中项目的图层 */
const isPageActive = ref(false)
const selectedId = ref(null)
/** 气泡窗项目 id，只有点击地图中心点时才设置 */
const popupProjectId = ref(null)
const projectList = ref([])
const statusOptions = ref([])
const managerOptions = ref([])

const pageInfo = ref({
  pageNum: 1,
  pageSize: 20,
  total: 0,
})

let requestSeq = 0

const hasMore = computed(() => projectList.value.length < pageInfo.value.total)

const searchParams = ref({
  status: '',
  managerId: '',
  projectName: '',
})

const popupProject = computed(() => {
  if (popupProjectId.value == null) return null
  const key = String(popupProjectId.value)
  return projectList.value.find((item) => String(item.id) === key) || null
})

/** 选中项目的图层数据，复用施工进度图层面板的加载与绘制 */
const layerProjectId = computed(() => (selectedId.value == null ? '' : String(selectedId.value)))
const layerActive = computed(() => isPageActive.value && Boolean(layerProjectId.value))

/**
 * 获取共享地图的 Cesium.Viewer。
 *
 * @returns {object|null} Viewer，地图未就绪时为 null
 */
const getMapViewer = () => cesiumMapRef.value?.getViewer() ?? null

/** 相机由列表选中统一飞行，图层加载完成后不再二次飞行 */
const layerMapAdapter = { getViewer: getMapViewer }

/**
 * 组装项目分页查询参数，空值不传。
 *
 * @returns {object} 请求参数
 */
const buildProjectQuery = () => {
  const { status, managerId, projectName } = searchParams.value
  const query = {
    pageNo: pageInfo.value.pageNum,
    pageSize: pageInfo.value.pageSize,
    projectName: projectName || undefined,
    status: status || undefined,
    managerId: managerId || undefined,
  }
  Object.keys(query).forEach((key) => {
    if (query[key] === undefined) delete query[key]
  })
  return query
}

/**
 * 同步选中项：当前选中仍在列表中则保留，否则清空（不默认选中第一项）。
 *
 * @param {Array<object>} list - 当前页项目列表
 * @returns {void}
 */
const syncSelectedProject = (list) => {
  if (selectedId.value == null) return
  const existed = list.find(
    (item) => String(item.id) === String(selectedId.value)
  )
  selectedId.value = existed?.id ?? null
}

/**
 * 拉取状态下拉和负责人选项。
 *
 * @returns {Promise<void>}
 */
const getManageInfo = async () => {
  try {
    const res = await api.getProjectQueryOptions({
      needManagerList: true,
      needStatusList: true,
    })
    if (res.code === 200) {
      statusOptions.value = res.data?.statusList || []
      managerOptions.value = res.data?.managerList || []
    }
  } catch (err) {
    console.error('获取筛选选项失败:', err)
  }
}

/**
 * 把分页结果写进列表（首页覆盖、后续页追加），不改变地图相机。
 *
 * @param {object|null|undefined} data - 分页接口 data
 * @param {boolean} append - 是否追加到已有列表
 * @returns {void}
 */
const applyProjectListResult = (data, append) => {
  const list = data?.list || []
  projectList.value = append ? [...projectList.value, ...list] : list
  pageInfo.value.total = data?.total || 0
  syncSelectedProject(projectList.value)
}

/**
 * 按当前筛选拉取一页项目；筛选变化后旧请求的结果直接丢弃。
 *
 * @param {boolean} [append=false] - true 时拉下一页并追加，false 时从第一页重载
 * @returns {Promise<void>}
 */
const getProjectList = async (append = false) => {
  const seq = ++requestSeq
  const flag = append ? loadingMore : loading
  pageInfo.value.pageNum = append ? pageInfo.value.pageNum + 1 : 1
  flag.value = true
  try {
    const res = await api.getProjectPage(buildProjectQuery())
    if (seq !== requestSeq) return
    if (res.code === 200) {
      applyProjectListResult(res.data, append)
    } else {
      if (append) pageInfo.value.pageNum -= 1
      ElMessage.error(res.msg || '获取列表失败')
    }
  } catch (err) {
    if (seq !== requestSeq) return
    if (append) pageInfo.value.pageNum -= 1
    console.error('获取项目列表失败:', err)
    ElMessage.error('获取列表失败，请重试')
  } finally {
    flag.value = false
  }
}

/**
 * 筛选变化后从第一页重载。
 *
 * @returns {void}
 */
const handleSearch = () => {
  getProjectList()
}

/**
 * 列表滚到底部时加载下一页。
 *
 * @returns {void}
 */
const loadMore = () => {
  if (loading.value || loadingMore.value || !hasMore.value) return
  getProjectList(true)
}

/**
 * 展开左侧项目列表，并关掉品牌介绍，避免收起列表后仍挡住地图。
 *
 * @returns {void}
 */
const expandProjectList = () => {
  heroVisible.value = false
  if (isCollapsed.value) isCollapsed.value = false
  resizeMapViewSoon()
}

/**
 * 选中列表卡片并让地图飞到该项目，地图随之展示该项目的图层数据。
 *
 * @param {object} item - 项目数据
 * @returns {void}
 */
const handleSelect = (item) => {
  if (!item) return
  selectedId.value = item.id
  popupProjectId.value = null
  focusProject(item)
  if (isMobile.value) mobileListOpen.value = false
}

/**
 * 点地图项目中心点：展开项目列表、选中对应项目、定位并弹出项目气泡窗。
 *
 * @param {{type: string, data: object}} payload - 标记点击参数
 * @returns {void}
 */
const handleProjectMarkerClick = ({ data }) => {
  if (!data) return
  if (!isMobile.value) expandProjectList()
  selectedId.value = data.id
  popupProjectId.value = data.id
  focusProject(data)
}

/**
 * 左键点地图空白处：关闭项目气泡窗。
 *
 * @returns {void}
 */
const handleMapBlankClick = () => {
  popupProjectId.value = null
}

/**
 * 展开或收起左侧项目列表。收起后地图铺满，不再露出品牌介绍。
 *
 * @returns {void}
 */
const toggleCollapse = () => {
  isCollapsed.value = !isCollapsed.value
  resizeMapViewSoon()
}

/**
 * 「开始使用」：展开左侧项目列表，进入可操作状态。
 *
 * @returns {void}
 */
const handleStartUse = () => {
  expandProjectList()
}

const { handleAction, handleCreateProject } = useProjectActions()

/**
 * 停用项目总览时解除地图点击、关闭气泡窗，项目图层随之隐藏。
 *
 * @returns {void}
 */
function releaseOverviewMapBindings() {
  isPageActive.value = false
  markerClickHandler.value = null
  mapBlankClickHandler.value = null
  popupProjectId.value = null
}

/**
 * 首次进入时拉选项和列表。
 *
 * @returns {Promise<void>}
 */
const initPage = async () => {
  await getManageInfo()
  await getProjectList()
}

watch(isMobile, (mobile) => {
  if (!mobile) {
    mobileListOpen.value = false
    return
  }
  heroVisible.value = false
  isCollapsed.value = true
  resizeMapViewSoon()
})

watch(projectList, (list) => {
  if (!isPageActive.value) return
  mapDataList.value = list
}, { flush: 'sync' })

watch(selectedId, (id) => {
  if (!isPageActive.value) return
  mapSelectedId.value = id
})

onMounted(() => {
  initPage()
})

onActivated(() => {
  isPageActive.value = true
  mapDataList.value = projectList.value
  mapSelectedId.value = selectedId.value
  markerClickHandler.value = handleProjectMarkerClick
  mapBlankClickHandler.value = handleMapBlankClick
  if (isFirstActivate.value) {
    isFirstActivate.value = false
    resizeMapViewSoon()
    return
  }
  popupProjectId.value = null
  getProjectList()
  const selected = projectList.value.find(
    (item) => String(item.id) === String(selectedId.value),
  )
  if (selected) focusProject(selected)
})

onDeactivated(releaseOverviewMapBindings)
</script>

<style scoped>
.project-manage-page {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: clip;
  pointer-events: none;
  background: transparent;
}

.hero-panel {
  pointer-events: auto;
  position: absolute;
  left: 0;
  top: 0;
  z-index: 15;
  width: 750px;
  max-width: 100%;
  height: 100%;
  box-sizing: border-box;
}

.list-panel {
  pointer-events: auto;
  position: absolute;
  left: 0;
  top: 0;
  z-index: 20;
  width: 750px;
  max-width: 100%;
  height: 100%;
  padding: 20px 0 0 20px;
  background: #f6f6f6;
  box-shadow: 1px 0 2px rgba(0, 0, 0, 0.03), 1px 0 6px -1px rgba(0, 0, 0, 0.02),
    2px 0 4px rgba(0, 0, 0, 0.02);
  transition: transform 0.25s ease, box-shadow 0.25s ease;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}

.list-panel :deep(.project-list-panel) {
  background: #ffffff;
  border-top: 1px solid #dadcde;
  border-left: 1px solid #dadcde;
  border-top-left-radius: 4px;
}

.list-panel.is-list-hidden {
  transform: translateX(-100%);
  box-shadow: none;
}

.mobile-project-btn {
  display: none;
}

@media (max-width: 768px) {
  .hero-panel {
    display: none !important;
  }

  .mobile-project-btn {
    pointer-events: auto;
    position: absolute;
    top: 12px;
    left: 12px;
    z-index: 25;
    display: inline-flex;
    align-items: center;
    height: 32px;
    padding: 0 12px;
    border: 0;
    border-radius: 16px;
    background: rgba(20, 40, 75, 0.45);
    color: #fff;
    font-size: 13px;
    backdrop-filter: blur(6px);
  }

  .list-panel :deep(.collapse-btn) {
    display: none;
  }

  .list-panel.is-mobile-open {
    top: auto;
    bottom: 0;
    z-index: 30;
    width: 100%;
    height: 70%;
    padding: 8px 0 0;
    border-radius: 16px 16px 0 0;
    transform: none;
  }
}
</style>
