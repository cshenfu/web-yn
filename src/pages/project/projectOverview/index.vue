<template>
  <div class="project-manage-page">
    <div class="list-panel map-side-panel" :class="{ collapsed: isCollapsed }">
      <button class="collapse-btn" type="button" @click="toggleCollapse">
        <el-icon>
          <ArrowLeft v-if="!isCollapsed" />
          <ArrowRight v-else />
        </el-icon>
      </button>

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
        @close="toggleCollapse"
      />
    </div>

    <ProjectMapPopup
      :project="selectedProject"
      :get-viewer="getMapViewer"
      @action="handleAction"
    />
  </div>
</template>

<script setup>
import { computed, onActivated, onMounted, ref, watch } from 'vue'
import { ArrowLeft, ArrowRight } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import ProjectListPanel from './components/ProjectListPanel.vue'
import ProjectMapPopup from './components/ProjectMapPopup.vue'
import * as api from '@/api/modules/project'
import { useSharedCesiumMap } from '@/composables/useSharedCesiumMap'
import { useProjectActions } from '@/composables/useProjectActions'

defineOptions({ name: 'projectOverview' })

const {
  cesiumMapRef,
  mapDataList,
  mapSelectedId,
  markerClickHandler,
  focusProject,
  resizeMapViewSoon,
} = useSharedCesiumMap()

const loading = ref(false)
const loadingMore = ref(false)
const isCollapsed = ref(false)
const isFirstActivate = ref(true)
const selectedId = ref(null)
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

const selectedProject = computed(() =>
  projectList.value.find((item) => String(item.id) === String(selectedId.value)) || null
)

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
 * 同步选中项：保留仍在列表中的选中，否则选第一条。
 *
 * @param {Array<object>} list - 当前页项目列表
 * @returns {void}
 */
const syncSelectedProject = (list) => {
  const existed = list.find(
    (item) => String(item.id) === String(selectedId.value)
  )
  selectedId.value = existed?.id ?? list[0]?.id ?? null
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
 * 选中列表卡片并让地图飞到该点。
 *
 * @param {object} item - 项目数据
 * @returns {void}
 */
const handleSelect = (item) => {
  if (!item) return
  selectedId.value = item.id
  focusProject(item)
}

/**
 * 点地图标记：选中对应项目并定位。
 *
 * @param {{type: string, data: object}} payload - 标记点击参数
 * @returns {void}
 */
const handleProjectMarkerClick = ({ data }) => {
  if (!data) return
  selectedId.value = data.id
  focusProject(data)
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
  mapDataList.value = list
}, { immediate: true, flush: 'sync' })

watch(selectedId, (id) => {
  mapSelectedId.value = id
}, { immediate: true })

onMounted(() => {
  markerClickHandler.value = handleProjectMarkerClick
  initPage()
})

onActivated(() => {
  if (isFirstActivate.value) {
    isFirstActivate.value = false
    resizeMapViewSoon()
    return
  }
  getProjectList()
})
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
  background: #ffffff;
  box-shadow: 1px 0 2px rgba(0, 0, 0, 0.03), 1px 0 6px -1px rgba(0, 0, 0, 0.02),
    2px 0 4px rgba(0, 0, 0, 0.02);
  transition: transform 0.25s ease;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}

.list-panel.collapsed {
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
  color: #0052d9;
  box-shadow: 4px 0 12px rgba(0, 0, 0, 0.14);
  cursor: pointer;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
