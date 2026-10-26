<template>
  <div class="project-manage-page">
    <div class="list-panel map-side-panel" :class="{ collapsed: isCollapsed }">
      <SideCollapseBtn :collapsed="isCollapsed" @toggle="toggleCollapse" />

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

    <TaskMapPopup
      :task="taskPopup"
      :get-viewer="getMapViewer"
      @compare="openTaskCompare"
    />
  </div>
</template>

<script setup>
import { computed, onActivated, onDeactivated, onMounted, ref, watch } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { ElMessage } from 'element-plus'
import SideCollapseBtn from '@/components/side-collapse-btn/index.vue'
import ProjectListPanel from './components/ProjectListPanel.vue'
import ProjectMapPopup from './components/ProjectMapPopup.vue'
import TaskMapPopup from './components/TaskMapPopup.vue'
import * as api from '@/api/modules/project'
import { useSharedCesiumMap } from '@/composables/useSharedCesiumMap'
import { useProjectActions } from '@/composables/useProjectActions'
import {
  collectRoadCenterLinesForProjects,
  fetchAllProjectsForOverview,
} from '@/utils/overviewRoadCenterLines'
import { collectFacilitiesForProjects } from '@/utils/overviewFacilities'
import { useOverviewTaskPopup } from './useOverviewTaskPopup'

defineOptions({ name: 'projectOverview' })

const {
  cesiumMapRef,
  mapDataList,
  mapSelectedId,
  markerClickHandler,
  roadLineClickHandler,
  fanClickHandler,
  facilityClickHandler,
  mapBlankClickHandler,
  focusProject,
  resizeMapViewSoon,
  setMapRoadCenterLines,
  clearMapRoadCenterLines,
  setMapFacilities,
  clearMapFacilities,
  focusRoadLine,
  focusFanPoint,
  focusFacility,
} = useSharedCesiumMap()

const {
  taskPopup,
  openRoadPopup,
  openFanPopup,
  openFacilityPopup,
  closeTaskPopup,
  resetTaskCache,
  openTaskCompare,
} = useOverviewTaskPopup()

const loading = ref(false)
const loadingMore = ref(false)
const isCollapsed = ref(false)
const isFirstActivate = ref(true)
const selectedId = ref(null)
/** 气泡窗项目 id，只有点击地图标记时才设置 */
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
let roadLoadSeq = 0
/** 页面处于激活状态时才允许把列表写回共享地图 */
let overviewActive = false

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

/**
 * 获取共享地图的 Cesium.Viewer。
 *
 * @returns {object|null} Viewer，地图未就绪时为 null
 */
const getMapViewer = () => cesiumMapRef.value?.getViewer() ?? null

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
 * 组装道路加载用的筛选参数（不含分页字段）。
 *
 * @returns {object} 筛选参数
 */
const buildRoadLoadQuery = () => {
  const { status, managerId, projectName } = searchParams.value
  const query = {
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
 * 加载当前筛选下全部项目的道路中心线、吊装平台与升压站到地图。
 *
 * @returns {Promise<void>}
 */
const syncOverviewMapFeatures = async () => {
  if (!overviewActive) return
  const seq = ++roadLoadSeq
  try {
    const projects = await fetchAllProjectsForOverview(api.getProjectPage, buildRoadLoadQuery())
    if (!overviewActive || seq !== roadLoadSeq) return
    const [lines, facilities] = await Promise.all([
      collectRoadCenterLinesForProjects(projects, api.getRoadDetail),
      collectFacilitiesForProjects(projects, api),
    ])
    if (!overviewActive || seq !== roadLoadSeq) return
    setMapRoadCenterLines(lines)
    setMapFacilities(facilities)
  } catch (err) {
    if (seq !== roadLoadSeq) return
    console.error('加载项目总览地图要素失败:', err)
  }
}

/**
 * 同步选中项：若当前有选中且仍在列表中则保留，否则清空（不默认选中第一项）。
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
      if (!append) syncOverviewMapFeatures()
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
  closeTaskPopup()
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
 * 选中列表卡片并让地图飞到该点。
 *
 * @param {object} item - 项目数据
 * @returns {void}
 */
const handleSelect = (item) => {
  if (!item) return
  selectedId.value = item.id
  popupProjectId.value = null
  closeTaskPopup()
  focusProject(item)
}

/**
 * 点地图项目中心点图标：选中对应项目、定位并弹出项目气泡窗。
 *
 * @param {{type: string, data: object}} payload - 标记点击参数
 * @returns {void}
 */
const handleProjectMarkerClick = ({ data }) => {
  if (!data) return
  selectedId.value = data.id
  popupProjectId.value = data.id
  closeTaskPopup()
  focusProject(data)
}

/**
 * 点地图道路中心线：关闭项目气泡窗，在折线上距点击处最近的位置弹出道路气泡窗，
 * 并保持当前朝向、30° 俯角飞到该路段。
 *
 * @param {{data: object, lngLat: {longitude: number, latitude: number}}} payload - 点击参数
 * @returns {void}
 */
const handleRoadLineClick = (payload) => {
  popupProjectId.value = null
  openRoadPopup(payload)
  focusRoadLine(payload?.data)
}

/**
 * 点地图风机图标：关闭项目气泡窗，在风机图标上方弹出风机气泡窗，
 * 并保持当前朝向、30° 俯角飞到该风机。
 *
 * @param {{data: object, lngLat: {longitude: number, latitude: number}}} payload - 点击参数
 * @returns {void}
 */
const handleFanClick = (payload) => {
  popupProjectId.value = null
  openFanPopup(payload)
  focusFanPoint(payload?.data)
}

/**
 * 点地图吊装平台 / 升压站：关闭项目气泡窗，弹出设施气泡窗，
 * 并保持当前朝向、30° 俯角飞到该设施。
 *
 * @param {{data: object, lngLat: {longitude: number, latitude: number}}} payload - 点击参数
 * @returns {void}
 */
const handleFacilityClick = (payload) => {
  popupProjectId.value = null
  openFacilityPopup(payload)
  focusFacility(payload?.data)
}

/**
 * 左键点地图空白处：关闭当前项目或施工要素气泡窗。
 *
 * @returns {void}
 */
const handleMapBlankClick = () => {
  popupProjectId.value = null
  closeTaskPopup()
}

/**
 * 展开或收起左侧面板。
 *
 * @returns {void}
 */
const toggleCollapse = () => {
  isCollapsed.value = !isCollapsed.value
  resizeMapViewSoon()
}

const { handleAction, handleCreateProject } = useProjectActions()

/** 离开项目总览进入数据总览时，保留当前地图要素 */
let preserveMapOnLeave = false

/**
 * 进入数据总览时标记保留地图，避免停用页面时清掉道路和设施。
 *
 * @param {object} to - 目标路由
 * @returns {void}
 */
function markMapPreservedOnLeave(to) {
  preserveMapOnLeave = to.name === 'cesium'
}

/**
 * 停用项目总览时解除地图点击。进入数据总览不改地图数据。
 *
 * @returns {void}
 */
function releaseOverviewMapBindings() {
  overviewActive = false
  roadLoadSeq += 1
  roadLineClickHandler.value = null
  fanClickHandler.value = null
  facilityClickHandler.value = null
  mapBlankClickHandler.value = null
  closeTaskPopup()
  if (preserveMapOnLeave) {
    markerClickHandler.value = null
    preserveMapOnLeave = false
    return
  }
  clearMapRoadCenterLines()
  clearMapFacilities()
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

watch(projectList, (list) => {
  if (!overviewActive) return
  mapDataList.value = list
}, { flush: 'sync' })

watch(selectedId, (id) => {
  if (!overviewActive) return
  mapSelectedId.value = id
})

onBeforeRouteLeave(markMapPreservedOnLeave)

onMounted(() => {
  initPage()
})

onActivated(() => {
  overviewActive = true
  mapDataList.value = projectList.value
  mapSelectedId.value = selectedId.value
  markerClickHandler.value = handleProjectMarkerClick
  roadLineClickHandler.value = handleRoadLineClick
  fanClickHandler.value = handleFanClick
  facilityClickHandler.value = handleFacilityClick
  mapBlankClickHandler.value = handleMapBlankClick
  if (isFirstActivate.value) {
    isFirstActivate.value = false
    resizeMapViewSoon()
    return
  }
  popupProjectId.value = null
  closeTaskPopup()
  resetTaskCache()
  getProjectList()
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

.list-panel.collapsed {
  transform: translateX(-100%);
  box-shadow: none;
}
</style>
