<template>
  <div class="project-overview-page">
    <TdMap
      ref="tdMapRef"
      class="overview-map"
      map-type="normal"
      height="100%"
      :data-list="projectList"
      @project-marker-click="handleProjectMarkerClick"
    />

    <ProjectRightList
      class="overview-right-list"
      :data-list="projectList"
      :status-options="statusOptions"
      :manager-options="managerOptions"
      :loading="listLoading"
      @filter-change="handleFilterChange"
      @item-click="handleProjectClick"
      @create-project="handleCreateProject"
    />
  </div>
</template>

<script setup>
import { ref, onMounted, onActivated, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import { useRouter } from 'vue-router'
import TdMap from '@/pages/tdMap/index.vue'
import ProjectRightList from './components/ProjectRightList.vue'
import * as api from '@/api/modules/project'

defineOptions({ name: 'projectOverview' })

const router = useRouter()
const tdMapRef = ref(null)

const projectList = ref([])
const listLoading = ref(false)
const statusOptions = ref([])
const managerOptions = ref([])

// 当前筛选条件，filter-change 时更新
const listFilter = ref({
  status: '',
  managerId: '',
  keyword: ''
})

const getManageInfo = async () => {
  const params = { needManagerList: true, needStatusList: true }
  try {
    const res = await api.getProjectQueryOptions(params)
    if (res.code === 200) {
      statusOptions.value = res.data?.statusList || []
      managerOptions.value = res.data?.managerList || []
    }
  } catch (err) {
    console.error(err)
  }
}

const getProjectList = async () => {
  const filter = listFilter.value
  const query = { pageNo: 1, pageSize: 10 }
  if (filter.status)    query.status      = filter.status
  if (filter.managerId) query.managerId   = filter.managerId
  if (filter.keyword)   query.projectName = filter.keyword

  listLoading.value = true
  try {
    const res = await api.getProjectPage(query)
    if (res.code === 200) {
      projectList.value = res.data?.list || []
    } else {
      ElMessage.error(res.msg || '获取列表失败')
    }
  } catch (err) {
    console.error('获取项目列表失败:', err)
  } finally {
    listLoading.value = false
  }
}

const handleFilterChange = (filter) => {
  listFilter.value = filter
  getProjectList()
}

const handleProjectClick = (item) => {
  router.push({
    path: '/projectInfo',
    query: { projectId: item.id }
  })
}

/**
 * 跳转到新建项目页面，与项目管理页「新建项目」入口一致。
 *
 * @returns {void}
 */
const handleCreateProject = () => {
  router.push('/projectManage/createProject')
}

const handleProjectMarkerClick = ({ type, data }) => {
  console.log('地图项目标记点击：', type, data)
}

onActivated(() => {
  nextTick(() => {
    tdMapRef.value?.resizeMapView()
  })
})

onMounted(async () => {
  await getManageInfo()
  getProjectList()
})
</script>

<style scoped>
.project-overview-page {
  position: relative;
  width: 100%;
  height: calc(100vh - var(--app-header-height, 56px));
  overflow: hidden;
  background: #f5f7fb;
}

.overview-map {
  width: 100%;
  height: 100%;
}

.overview-right-list {
  position: absolute;
  left: 0;
  top: 0;
  z-index: 500;
  width: 50%;
  height: 100%;
}
</style>