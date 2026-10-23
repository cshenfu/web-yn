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
        :area-code-options="areaCodeOptions"
        :search-params="searchParams"
        :page-info="pageInfo"
        :selected-id="selectedId"
        :loading="loading"
        @search="handleSearch"
        @reset="handleReset"
        @page-change="handlePageChange"
        @select="handleSelect"
        @action="handleAction"
        @create-project="handleCreateProject"
      />
    </div>
  </div>
</template>

<script setup>
import { onActivated, onMounted, ref, watch } from 'vue'
import { ArrowLeft, ArrowRight } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import ProjectListPanel from './components/ProjectListPanel.vue'
import { getProvince } from '@/api/modules/base'
import * as api from '@/api/modules/project'
import { useSharedCesiumMap } from '@/composables/useSharedCesiumMap'
import { useProjectActions } from '@/composables/useProjectActions'

defineOptions({ name: 'projectOverview' })

const {
  mapDataList,
  mapSelectedId,
  markerClickHandler,
  focusProject,
  resizeMapViewSoon,
} = useSharedCesiumMap()

const loading = ref(false)
const isCollapsed = ref(false)
const isFirstActivate = ref(true)
const selectedId = ref(null)
const projectList = ref([])
const areaCodeOptions = ref([])
const statusOptions = ref([])
const managerOptions = ref([])

const pageInfo = ref({
  pageNum: 1,
  pageSize: 10,
  total: 0,
})

const searchParams = ref(createEmptySearchParams())

/**
 * 生成空的筛选条件。
 *
 * @returns {object} 筛选表单初始值
 */
function createEmptySearchParams() {
  return {
    status: '',
    managerId: '',
    areaCode: [],
    createDate: [],
    projectName: '',
  }
}

/**
 * 从 cascader 数组中分别提取省/市/区 code。
 *
 * @param {Array<string>} areaCode - 级联选中值
 * @returns {{province: string, city: string, district: string}} 省市区编码
 */
const parseAreaCode = (areaCode = []) => ({
  province: areaCode[0] || '',
  city: areaCode[1] || '',
  district: areaCode[2] || '',
})

/**
 * 组装项目分页查询参数，空值不传。
 *
 * @returns {object} 请求参数
 */
const buildProjectQuery = () => {
  const params = searchParams.value
  const { province, city, district } = parseAreaCode(params.areaCode)
  const query = {
    pageNo: pageInfo.value.pageNum,
    pageSize: pageInfo.value.pageSize,
    projectName: params.projectName || undefined,
    status: params.status || undefined,
    managerId: params.managerId || undefined,
    province: province || undefined,
    city: city || undefined,
    district: district || undefined,
    createTimeStart: params.createDate?.[0] || undefined,
    createTimeEnd: params.createDate?.[1] || undefined,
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
 * 拉取省市区级联数据。
 *
 * @returns {Promise<void>}
 */
const getAreaData = async () => {
  try {
    const res = await getProvince()
    if (res.code === 200) {
      areaCodeOptions.value = res.data?.subList || []
    }
  } catch (err) {
    console.error('获取区域数据失败:', err)
  }
}

/**
 * 把分页结果写进列表，不改变地图相机。
 *
 * @param {object|null|undefined} data - 分页接口 data
 * @returns {void}
 */
const applyProjectListResult = (data) => {
  projectList.value = data?.list || []
  pageInfo.value.total = data?.total || 0
  syncSelectedProject(projectList.value)
}

/**
 * 按当前筛选和分页拉取项目列表。
 *
 * @returns {Promise<void>}
 */
const getProjectList = async () => {
  loading.value = true
  try {
    const res = await api.getProjectPage(buildProjectQuery())
    if (res.code === 200) {
      applyProjectListResult(res.data)
    } else {
      ElMessage.error(res.msg || '获取列表失败')
    }
  } catch (err) {
    console.error('获取项目列表失败:', err)
    ElMessage.error('获取列表失败，请重试')
  } finally {
    loading.value = false
  }
}

/**
 * 点搜索后查第一页。
 *
 * @returns {void}
 */
const handleSearch = () => {
  pageInfo.value.pageNum = 1
  getProjectList()
}

/**
 * 清空筛选后查第一页。
 *
 * @returns {void}
 */
const handleReset = () => {
  searchParams.value = createEmptySearchParams()
  pageInfo.value.pageNum = 1
  getProjectList()
}

/**
 * 处理分页或每页条数变化。
 *
 * @param {{pageNum: number, pageSize: number}} payload - 分页参数
 * @returns {void}
 */
const handlePageChange = ({ pageNum, pageSize }) => {
  pageInfo.value.pageNum = pageNum
  pageInfo.value.pageSize = pageSize
  getProjectList()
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

/**
 * 当前页删空且不是第一页时，页码减 1。
 *
 * @returns {void}
 */
const rewindPageIfLastItem = () => {
  if (projectList.value.length === 1 && pageInfo.value.pageNum > 1) {
    pageInfo.value.pageNum -= 1
  }
}

const { handleAction, handleCreateProject } = useProjectActions({
  onDeleted: () => {
    rewindPageIfLastItem()
    getProjectList()
  },
})

/**
 * 首次进入时拉选项和列表。
 *
 * @returns {Promise<void>}
 */
const initPage = async () => {
  await getManageInfo()
  await getAreaData()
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
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 4px 0 18px rgba(0, 0, 0, 0.14);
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
  color: #409eff;
  box-shadow: 4px 0 12px rgba(0, 0, 0, 0.14);
  cursor: pointer;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
