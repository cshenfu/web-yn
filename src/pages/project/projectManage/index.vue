<template>
  <div class="project-manage-page">
    <SearchBar
      v-model="searchParams"
      @search="handleSearch"
      @reset="handleReset"
    >
      <template #default="{ form }">
        <el-form-item>
          <el-select
            v-model="form.status"
            placeholder="请选择项目状态"
            clearable
            style="width: 160px"
          >
            <el-option label="待启动" value="pending" />
            <el-option label="施工中" value="running" />
            <el-option label="停工中" value="stopped" />
            <el-option label="已完工" value="finished" />
          </el-select>
        </el-form-item>

        <el-form-item >
          <el-select
            v-model="form.manager"
            placeholder="请选择负责人"
            clearable
            style="width: 160px"
          >
            <el-option
              v-for="item in managerOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>

        <el-form-item >
          <el-cascader
            v-model="form.areaCode"
            :options="areaCodeOptions"
            :props="areaCascaderProps"
            placeholder="请选择所属区域"
            clearable
            filterable
            collapse-tags
            style="width: 220px"
          />
        </el-form-item>

        <el-form-item label="创建日期">
          <el-date-picker
            v-model="form.createDate"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD"
            style="width: 260px"
          />
        </el-form-item>

        <el-form-item >
          <el-input
            v-model="form.projectName"
            placeholder="请输入项目名称"
            clearable
            style="width: 200px"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
      </template>

      <template #actions>
        <el-button type="primary" @click="handleCreateProject">
          <el-icon>
            <Plus />
          </el-icon>
          <span>新建项目</span>
        </el-button>
      </template>
    </SearchBar>

    <div class="table-card">
      <el-table
        :data="projectList"
        stripe
        style="width: 100%"
      >
        <el-table-column
          v-for="column in projectTableColumns"
          :key="column.prop || column.label"
          :prop="column.prop"
          :label="column.label"
          :width="column.width"
          :min-width="column.minWidth"
          :fixed="column.fixed"
          :class-name="column.slot === 'action' ? 'operation-column' : ''"
          align="center"
        >
          <template #default="{ row }">
            <template v-if="column.slot === 'status'">
              <el-tag
                :type="statusMap[row.status]?.type"
                effect="light"
              >
                {{ statusMap[row.status]?.label || '-' }}
              </el-tag>
            </template>

            <template v-else-if="column.slot === 'action'">
              <el-button link type="primary" @click="handleProjectSetting(row)">
                项目设置
              </el-button>
              <el-button link type="primary" @click="handleDesignData(row)">
                设计数据
              </el-button>
              <el-button link type="primary" @click="handleConstructionData(row)">
                施工数据
              </el-button>
              <el-button link type="primary" @click="handleView(row)" v-if="row.status === 'running'||row.status === 'finished'">
                可视化分析
              </el-button>
              <el-button link type="primary" @click="computedTrack(row)" v-if="row.status === 'running'||row.status === 'finished'">
                计算追踪
              </el-button>
              <el-button link type="danger" @click="deletProject(row)">
                删除项目
              </el-button>
            </template>

            <template v-else>
              {{ row[column.prop] || '-' }}
            </template>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-wrapper">
        <el-pagination
          v-model:current-page="pageInfo.pageNum"
          v-model:page-size="pageInfo.pageSize"
          :page-sizes="[10, 20, 50, 100]"
          :total="pageInfo.total"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="handleSizeChange"
          @current-change="handleCurrentChange"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Plus } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import SearchBar from '@/components/SearchBar/index.vue'
import { projectTableColumns } from './manageList'
import { getProvince } from '@/api/modules/base';
defineOptions({
  name: 'projectManage'
})

const route = useRoute()
const router = useRouter()
const searchParams = ref({
  status: '',
  manager: '',
  areaCode: [],
  createDate: [],
  projectName: ''
})

const pageInfo = ref({
  pageNum: 1,
  pageSize: 10,
  total: 0
})

const statusMap = {
  pending: {
    label: '待启动',
    type: 'info'
  },
  running: {
    label: '施工中',
    type: 'primary'
  },
  stopped: {
    label: '停工中',
    type: 'danger'
  },
  finished: {
    label: '已完工',
    type: 'success'
  }
}

const managerOptions = ref([
  { label: '张三', value: '张三' },
  { label: '李四', value: '李四' },
  { label: '王五', value: '王五' }
])

const areaCascaderProps = {
  label: 'regionName',
  value: 'regionCode',
  children: 'subList',
  checkStrictly: true,
  emitPath: true
}

const areaCodeOptions = ref([])

const allProjectList = ref([
  {
    id: 1,
    projectName: '湖北武汉风电场一期项目',
    location: '湖北武汉',
    areaCode: '420100',
    status: 'running',
    manager: '张三',
    period: '2026-04-01 至 2026-08-30',
    createDate: '2026-04-18'
  },
  {
    id: 2,
    projectName: '内蒙古包头风电施工项目',
    location: '内蒙古包头',
    areaCode: '150200',
    status: 'pending',
    manager: '李四',
    period: '2026-05-01 至 2026-10-30',
    createDate: '2026-04-15'
  },
  {
    id: 3,
    projectName: '甘肃酒泉风电场建设项目',
    location: '甘肃酒泉',
    areaCode: '620900',
    status: 'stopped',
    manager: '王五',
    period: '2026-03-01 至 2026-09-30',
    createDate: '2026-04-10'
  },
  {
    id: 4,
    projectName: '湖北武汉风电场二期项目',
    location: '湖北武汉',
    areaCode: '420100',
    status: 'finished',
    manager: '张三',
    period: '2025-08-01 至 2026-03-30',
    createDate: '2026-01-20'
  }
])

const projectList = ref([])

// 获取区域数据
const getAreaData = async() => {
  try {
    const res = await getProvince();
    if (res.code === 200) {
        areaCodeData.value = res.data?.subList;
        areaCodeOptions.value =res.data?.subList;
    }
} catch (e) {
    console.log(e);
}
}
const getSelectedAreaCode = () => {
  const areaCode = searchParams.value.areaCode || []
  return areaCode.length ? areaCode[areaCode.length - 1] : ''
}

const getProjectList = () => {
  const params = searchParams.value

  const query = {
    status: params.status,
    manager: params.manager,
    areaCode: getSelectedAreaCode(),
    projectName: params.projectName,
    startDate: params.createDate?.[0] || '',
    endDate: params.createDate?.[1] || '',
    pageNum: pageInfo.value.pageNum,
    pageSize: pageInfo.value.pageSize
  }

  console.log('请求接口参数：', query)

  let list = [...allProjectList.value]

  if (query.status) {
    list = list.filter((item) => item.status === query.status)
  }

  if (query.manager) {
    list = list.filter((item) => item.manager === query.manager)
  }

  if (query.areaCode) {
    list = list.filter((item) => item.areaCode === query.areaCode)
  }

  if (query.projectName) {
    list = list.filter((item) => item.projectName.includes(query.projectName))
  }

  if (query.startDate && query.endDate) {
    list = list.filter((item) => {
      return item.createDate >= query.startDate && item.createDate <= query.endDate
    })
  }

  pageInfo.value.total = list.length

  const start = (pageInfo.value.pageNum - 1) * pageInfo.value.pageSize
  const end = start + pageInfo.value.pageSize

  projectList.value = list.slice(start, end)
}

const handleSearch = () => {
  pageInfo.value.pageNum = 1
  getProjectList()
}

const handleReset = () => {
  pageInfo.value.pageNum = 1
}

const handleSizeChange = (size) => {
  pageInfo.value.pageSize = size
  pageInfo.value.pageNum = 1
  getProjectList()
}

const handleCurrentChange = (page) => {
  pageInfo.value.pageNum = page
  getProjectList()
}

const handleCreateProject = () => {
  router.push('/projectManage/createProject')
}

const handleProjectSetting = (row) => {
  router.push({
    path: '/projectManage/createProject',
    query: {
      projectId: row.id,
      projectName: row.projectName
    }
  })
}

const handleDesignData = (row) => {
  router.push({
    path: '/projectManage/designData',
    query: {
      projectId: row.id,
      projectName: row.projectName
    }
  })
}

const handleConstructionData = (row) => {
  router.push({
    path: '/projectManage/constructionData',
    query: {
      projectId: row.id,
      projectName: row.projectName
    }
  })
}

const handleView = (row) => {
  router.push('/cesium')
}

const computedTrack = (row) => {
  console.log("计算追踪")
}

const deletProject = (row) => {
  console.log("删除项目")
}

onMounted(async() => {
  await getAreaData()
  getProjectList()
})
</script>

<style scoped>
.project-manage-page {
  min-height: calc(100vh - 80px);
  padding: 20px;
  background: #f5f7fb;
  box-sizing: border-box;
}

.table-card {
  margin-top: 16px;
  padding: 20px;
  background: #ffffff;
  border-radius: 8px;
  box-sizing: border-box;
}

.pagination-wrapper {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
}

:deep(.el-button .el-icon) {
  margin-right: 4px;
}

:deep(.operation-column .cell) {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  column-gap: 8px;
  row-gap: 6px;
  justify-items: stretch;
  align-items: center;
}

:deep(.operation-column .el-button) {
  width: 100%;
  justify-content: flex-start;
  margin-left: 0;
  padding-left: 0;
  padding-right: 0;
}

:deep(.operation-column .el-button + .el-button) {
  margin-left: 0;
}
</style>