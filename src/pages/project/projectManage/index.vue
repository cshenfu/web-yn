<template>
  <div class="project-manage-page">
    <div class="manage-card">
      <ProjectFilterBar
        :search-params="searchParams"
        :status-options="statusOptions"
        :manager-options="managerOptions"
        :area-code-options="areaCodeOptions"
        @search="handleSearch"
        @create-project="handleCreateProject"
      />

      <ProjectTable
        v-if="!isMobile"
        :data-list="projectList"
        :status-options="statusOptions"
        :area-code-options="areaCodeOptions"
        :active-status="searchParams.status || ''"
        :page-info="pageInfo"
        :loading="loading"
        @status-change="handleStatusChange"
        @page-change="handlePageChange"
        @action="handleAction"
      />
      <ProjectMobileList
        v-else
        :data-list="projectList"
        :area-code-options="areaCodeOptions"
        :page-info="pageInfo"
        :loading="loading"
        @page-change="handlePageChange"
        @action="handleAction"
      />
    </div>
  </div>
</template>

<script setup>
import { onActivated, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import ProjectFilterBar from './components/ProjectFilterBar.vue'
import ProjectTable from './components/ProjectTable.vue'
import ProjectMobileList from './components/ProjectMobileList.vue'
import { getProvince } from '@/api/modules/base'
import { subList } from '@/assets/js/ynArea'
import * as api from '@/api/modules/project'
import { useProjectActions } from '@/composables/useProjectActions'
import { useMobileViewport } from '@/composables/useMobileViewport'

defineOptions({ name: 'projectManage' })

const { isMobile } = useMobileViewport()
const loading = ref(false)
const isFirstActivate = ref(true)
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
 * 组装项目分页查询参数，空值不传；创建日期按整天范围查询。
 *
 * @returns {object} 请求参数
 */
const buildProjectQuery = () => {
  const params = searchParams.value
  const [province, city, district] = params.areaCode || []
  const [startDay, endDay] = params.createDate || []
  const query = {
    pageNo: pageInfo.value.pageNum,
    pageSize: pageInfo.value.pageSize,
    projectName: params.projectName?.trim(),
    status: params.status,
    managerId: params.managerId,
    province,
    city,
    district,
    createTimeStart: startDay && `${startDay} 00:00:00`,
    createTimeEnd: endDay && `${endDay} 23:59:59`,
  }
  return Object.fromEntries(
    Object.entries(query).filter(([, value]) => value !== undefined && value !== '')
  )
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
 * 拉取省市区级联数据，同时用于位置列的名称翻译。
 *
 * @returns {Promise<void>}
 */
const getAreaData = async () => {
      areaCodeOptions.value = subList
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
      projectList.value = res.data?.list || []
      pageInfo.value.total = res.data?.total || 0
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
 * 按当前条件查询第一页。
 *
 * @returns {void}
 */
const handleSearch = () => {
  pageInfo.value.pageNum = 1
  getProjectList()
}

/**
 * 表头状态筛选，与筛选栏的项目状态保持同步。
 *
 * @param {string} status - 状态码，空串表示全部
 * @returns {void}
 */
const handleStatusChange = (status) => {
  searchParams.value.status = status
  handleSearch()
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

onMounted(() => {
  getManageInfo()
  getAreaData()
  getProjectList()
})

onActivated(() => {
  if (isFirstActivate.value) {
    isFirstActivate.value = false
    return
  }
  getProjectList()
})
</script>

<style scoped>
.project-manage-page {
  --el-color-primary: #0052d9;
  --el-color-primary-light-3: #4d86e4;
  --el-color-primary-dark-2: #0042ae;
  --el-border-color: #dadcde;
  --el-border-radius-base: 4px;
  --el-text-color-placeholder: #9ca1a7;
  box-sizing: border-box;
  height: calc(100vh - var(--app-header-height, 72px));
  padding: 20px;
  background: #f6f6f6;
}

.manage-card {
  box-sizing: border-box;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 20px;
  background: #ffffff;
  border: 1px solid #dadcde;
  border-radius: 4px;
}

@media (max-width: 768px) {
  .project-manage-page,
  .manage-card {
    padding: 12px;
  }
}
</style>
