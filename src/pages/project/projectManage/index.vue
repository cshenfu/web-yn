<template>
  <div class="project-manage-page">
    <SearchBar
      v-model="searchParams"
      @search="handleSearch"
      @reset="handleReset"
    >
      <template #default="{ form }">
        <el-form-item>
          <el-select v-model="form.status" placeholder="请选择项目状态" clearable style="width: 160px">
            <el-option
              v-for="item in statusOptions"
              :key="item.code"
              :label="item.desc"
              :value="item.code"
            />
          </el-select>
        </el-form-item>

        <el-form-item>
          <el-select v-model="form.managerId" placeholder="请选择负责人" clearable style="width: 160px">
            <el-option
              v-for="item in managerOptions"
              :key="item.managerId"
              :label="item.managerName"
              :value="item.managerId"
            />
          </el-select>
        </el-form-item>

        <el-form-item>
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
            type="datetimerange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            value-format="YYYY-MM-DD HH:mm:ss"
            style="width: 260px"
          />
        </el-form-item>

        <el-form-item>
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
          <el-icon><Plus /></el-icon>
          <span>新建项目</span>
        </el-button>
      </template>
    </SearchBar>

    <div class="table-card">
      <el-table
        :data="projectList"
        :loading="loading"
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
              <el-tag :type="statusMap[row.status]?.type" effect="light">
                {{ statusMap[row.status]?.label || '-' }}
              </el-tag>
            </template>

            <template v-else-if="column.slot === 'action'">
              <el-button link type="primary" @click="handleProjectSetting(row)">
                项目设置
              </el-button>
              <el-button
              v-if="row.status !== 'IN_PROGRESS'"
              link type="primary" @click="handleDesignData(row)">
                设计数据
              </el-button>
              <el-button link type="primary" @click="handleConstructionData(row)">
                施工数据
              </el-button>
              <el-button
                v-if="row.status === 'IN_PROGRESS' || row.status === 'COMPLETED'"
                link
                type="primary"
                @click="handleView(row)"
              >
                可视化分析
              </el-button>
              <el-button
                v-if="row.status === 'IN_PROGRESS' || row.status === 'COMPLETED'"
                link
                type="primary"
                @click="computedTrack(row)"
              >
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
import { ref, onMounted, onActivated } from 'vue'
import { useRouter } from 'vue-router'
import { Plus } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import SearchBar from '@/components/searchBar/index.vue'
import { projectTableColumns } from './manageList'
import { getProvince } from '@/api/modules/base'
import * as api from '@/api/modules/project'

defineOptions({ name: 'projectManage' })

const router = useRouter()

// ─── 状态 ──────────────────────────────────────────────────
const loading = ref(false)
const projectList = ref([])
const areaCodeOptions = ref([])
const statusOptions  = ref([])
const managerOptions = ref([])
const getManageInfo = async () => {
  try {
    const res = await api.getProjectQueryOptions({
      needManagerList: true,
      needStatusList:  true,
    })
    if (res.code === 200) {
      statusOptions.value  = res.data?.statusList  || []
      managerOptions.value = res.data?.managerList || []
    }
  } catch (err) {
    console.error('获取筛选选项失败:', err)
  }
}
const pageInfo = ref({
  pageNum: 1,
  pageSize: 10,
  total: 0,
})

const searchParams = ref({
  status:      '',
  managerId:   '',
  areaCode:    [],  // cascader 返回数组，如 ['530000', '532500', '532502']
  createDate:  [],  // ['2026-05-01', '2026-05-31']
  projectName: '',
})

// ─── 枚举 ──────────────────────────────────────────────────
const statusMap = {
  PENDING:     { label: '待启动', type: 'info'    },
  IN_PROGRESS: { label: '施工中', type: 'primary' },
  SUSPENDED:   { label: '暂停中', type: 'warning' },
  COMPLETED:   { label: '已完工', type: 'success' },
}

const areaCascaderProps = {
  label:         'regionName',
  value:         'regionCode',
  children:      'subList',
  checkStrictly: true,
  emitPath:      true,
}

// ─── 工具函数 ───────────────────────────────────────────────

/**
 * 从 cascader 数组中分别提取省/市/区 code
 * ['530000', '532500', '532502'] → { province, city, district }
 */
const parseAreaCode = (areaCode = []) => ({
  province: areaCode[0] || '',
  city:     areaCode[1] || '',
  district: areaCode[2] || '',
})

/**
 * 日期字符串转时间戳（结束日期取当天 23:59:59）
 */
const toTimestamp = (dateStr, isEnd = false) => {
  const date = new Date(dateStr)
  return Math.floor(date.getTime() / 1000)
}

// ─── 数据获取 ───────────────────────────────────────────────

const getAreaData = async () => {
  try {
    const res = await getProvince()
    if (res.code === 200) {
      areaCodeOptions.value = res.data?.subList || []
    }
  } catch (e) {
    console.error('获取区域数据失败:', e)
  }
}

const getProjectList = async () => {
  const params = searchParams.value
  const { province, city, district } = parseAreaCode(params.areaCode)

  const query = {
    pageNo:          pageInfo.value.pageNum,
    pageSize:        pageInfo.value.pageSize,
    projectName:     params.projectName || undefined,
    status:          params.status      || undefined,
    managerId:       params.managerId   || undefined,
    province:        province           || undefined,
    city:            city               || undefined,
    district:        district           || undefined,
    createTimeStart: params.createDate?.[0]       || undefined,
    createTimeEnd:   params.createDate?.[1] || undefined,
  }

  // 去掉值为 undefined 的字段
  Object.keys(query).forEach(k => query[k] === undefined && delete query[k])

  console.log('请求接口参数：', query)

  loading.value = true
  try {
    const res = await api.getProjectPage(query)
    if (res.code === 200) {
      projectList.value = res.data?.list  || []
      pageInfo.value.total = res.data?.total || 0
    } else {
      ElMessage.error(res.msg || '获取列表失败')
    }
  } catch (e) {
    console.error('获取项目列表失败:', e)
    ElMessage.error('获取列表失败，请重试')
  } finally {
    loading.value = false
  }
}

// ─── 搜索 / 分页 ────────────────────────────────────────────
const handleSearch = () => {
  pageInfo.value.pageNum = 1
  getProjectList()
}

const handleReset = () => {
  pageInfo.value.pageNum = 1
  getProjectList()
}

const handleSizeChange = (size) => {
  pageInfo.value.pageSize = size
  pageInfo.value.pageNum  = 1
  getProjectList()
}

const handleCurrentChange = (page) => {
  pageInfo.value.pageNum = page
  getProjectList()
}

// ─── 操作按钮 ───────────────────────────────────────────────
const handleCreateProject = () => {
  router.push('/projectManage/createProject')
}

const handleProjectSetting = (row) => {
  router.push({
    path:  '/projectManage/createProject',
    query: { projectId: row.id, projectName: row.projectName },
  })
}

const handleDesignData = (row) => {
  router.push({
    path:  '/projectManage/designData',
    query: { projectId: row.id, projectName: row.projectName },
  })
}

const handleConstructionData = (row) => {
  router.push({
    path:  '/projectManage/constructionData',
    query: { projectId: row.id, projectName: row.projectName },
  })
}

const handleView = (row) => {
  router.push({
    path:'/cesium',
    query: { projectId: row.id, projectName: row.projectName }
  })
}

const computedTrack = (row) => {
  console.log('计算追踪', row)
}

const deletProject = async (row) => {
  try {
    await ElMessageBox.confirm(
      `是否删除 ${row.projectName} 项目？`,
      '删除确认',
      {
        confirmButtonText: '删除',
        cancelButtonText:  '取消',
        type:              'warning',
        confirmButtonClass: 'el-button--danger',
      }
    )
  } catch {
    // 用户点取消，不做任何处理
    return
  }

  try {
    const res = await api.deleteProject(row.id)
    if (res.code === 200) {
      ElMessage.success('删除成功')
      // 若当前页只剩一条记录且不是第一页，退回上一页
      if (projectList.value.length === 1 && pageInfo.value.pageNum > 1) {
        pageInfo.value.pageNum -= 1
      }
      getProjectList()
    } else {
      ElMessage.error(res.msg || '删除失败')
    }
  } catch (e) {
    console.error('删除项目失败:', e)
    ElMessage.error('删除失败，请重试')
  }
}

// ─── 初始化 ─────────────────────────────────────────────────
const initPage = async () => {
  await getManageInfo()
  await getAreaData()
  getProjectList()
}

// 首次进入页面
onMounted(initPage)

// keep-alive 缓存下，从创建/编辑页返回时重新刷新列表
onActivated(getProjectList)
</script>

<style scoped>
.project-manage-page {
  min-height: calc(100vh - 80px);
  padding: 20px;
  background: #f5f7fb;
  box-sizing: border-box;
}



.pagination-wrapper {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
}
:deep(.el-tag){
  width: 60px;
  height: 24px;
  border-radius: 12px;
}

:deep(.el-button .el-icon) {
  margin-right: 4px;
}

:deep(.el-form--inline .el-form-item) {
  margin-right: 10px;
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
