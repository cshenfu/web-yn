<template>
  <div class="report-generate-page">
    <SearchBar
      v-model="searchParams"
      @search="handleSearch"
      @reset="handleReset"
    >
      <template #default="{ form }">
        <el-form-item>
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
    </SearchBar>

    <div class="table-card">
      <el-table
        :data="reportList"
        v-loading="loading"
        style="width: 100%"
      >
        <el-table-column
          v-for="column in reportTableColumns"
          :key="column.prop || column.label"
          :prop="column.prop"
          :label="column.label"
          :width="column.width"
          :min-width="column.minWidth"
          :fixed="column.fixed"
          align="center"
        >
          <template #default="{ row }">
            <template v-if="column.slot === 'priceLibrary'">
              <span
                :class="row.priceSetFlag ? 'price-set' : 'price-not-set'"
              >
                {{ row.priceSetFlag ? '已设置' : '未设置' }}
              </span>
            </template>

            <template v-else-if="column.slot === 'settlementReport'">
              <el-button
                link
                :class="{ 'report-download-btn': hasSettlementReport(row) }"
                :disabled="!hasSettlementReport(row)"
                @click="handleDownloadSettlement(row)"
              >
                <el-icon>
                  <Download v-if="hasSettlementReport(row)" />
                </el-icon>
                <span>
                  {{ hasSettlementReport(row) ? '下载报告' : '待生成' }}
                </span>
              </el-button>
            </template>

            <template v-else-if="column.slot === 'acceptanceReport'">
              <el-button
                link
                :class="{ 'report-download-btn': hasAcceptanceReport(row) }"
                :disabled="!hasAcceptanceReport(row)"
                @click="handleDownloadAcceptance(row)"
              >
                <el-icon>
                  <Download v-if="hasAcceptanceReport(row)" />
                </el-icon>
                <span>
                  {{ hasAcceptanceReport(row) ? '下载报告' : '待生成' }}
                </span>
              </el-button>
            </template>

            <template v-else-if="column.slot === 'action'">
              <div class="action-buttons">
                <el-button
                  link
                  type="primary"
                  @click="handlePriceLibrary(row)"
                >
                  价格设置
                </el-button>
                <el-button
                  link
                  type="primary"
                  @click="handleGenerateReport(row)"
                >
                  {{ hasGeneratedReport(row) ? '重新生成' : '一键生成' }}
                </el-button>
              </div>
            </template>

            <template v-else>
              {{ column.prop === 'manager' ? (row.managerName || '-') :
                 column.prop === 'finishDate' ? formatDate(row.endDate) :
                 row[column.prop] || '-' }}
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

    <PriceLibraryDialog
      v-model="priceDialogVisible"
      :row="currentPriceRow"
      :project-id="currentPriceRow?.projectId || currentPriceRow?.id"
      :user-name="userName"
      @confirm="handlePriceConfirm"
    />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { Download } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import SearchBar from '@/components/searchBar/index.vue'
import PriceLibraryDialog from '@/components/report/PriceLibraryDialog.vue'
import * as api from '@/api/modules/report'
import { reportTableColumns } from './reportList'

defineOptions({
  name: 'reportGenerate',
})

const useDefaultPriceLibrary = ref(true)
const priceDialogVisible = ref(false)
const currentPriceRow = ref(null)
const userName = sessionStorage.getItem('userName') || ''

const searchParams = ref({
  manager: '',
  areaCode: [],
  projectName: '',
})

const pageInfo = ref({
  pageNum: 1,
  pageSize: 10,
  total: 0,
})

const managerOptions = ref([
  { label: '张三', value: '张三' },
  { label: '李四', value: '李四' },
  { label: '王五', value: '王五' },
])

const areaCascaderProps = {
  label: 'regionName',
  value: 'regionCode',
  children: 'subList',
  checkStrictly: true,
  emitPath: true,
}

const areaCodeOptions = ref([
  {
    regionName: '湖北省',
    regionCode: '420000',
    subList: [
      {
        regionName: '武汉市',
        regionCode: '420100',
        subList: [
          {
            regionName: '武昌区',
            regionCode: '420106',
          },
          {
            regionName: '洪山区',
            regionCode: '420111',
          },
        ],
      },
    ],
  },
  {
    regionName: '内蒙古自治区',
    regionCode: '150000',
    subList: [
      {
        regionName: '包头市',
        regionCode: '150200',
      },
    ],
  },
  {
    regionName: '甘肃省',
    regionCode: '620000',
    subList: [
      {
        regionName: '酒泉市',
        regionCode: '620900',
      },
    ],
  },
])

const reportList = ref([])
const loading = ref(false)

const getSelectedAreaCode = () => {
  const areaCode = searchParams.value.areaCode || []
  return areaCode.length ? areaCode[areaCode.length - 1] : ''
}

const formatDate = (dateValue) => {
  if (Array.isArray(dateValue)) {
    const [year, month, day] = dateValue
    if (!year || !month || !day) return '-'
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  }
  return dateValue || '-'
}

const hasSettlementReport = (row) => Boolean(row.projectBudgetReportPath)
const hasAcceptanceReport = (row) => Boolean(row.projectCheckReportPath)
const hasGeneratedReport = (row) =>
  hasSettlementReport(row) || hasAcceptanceReport(row)

const getReportList = async () => {
  const params = searchParams.value

  const query = {
    manager: params.manager,
    areaCode: getSelectedAreaCode(),
    projectName: params.projectName,
    useDefaultPriceLibrary: useDefaultPriceLibrary.value,
    pageNo: pageInfo.value.pageNum,
    pageSize: pageInfo.value.pageSize,
  }

  loading.value = true
  try {
    const res = await api.getReportList(query)
    if (res.code === 200) {
      reportList.value = res.data?.list || []
      pageInfo.value.total = Number(res.data?.total || 0)
    } else {
      reportList.value = []
      pageInfo.value.total = 0
      ElMessage.error(res.msg || '获取报告列表失败')
    }
  } catch (error) {
    reportList.value = []
    pageInfo.value.total = 0
    ElMessage.error(error?.message || '获取报告列表失败')
    console.error('获取报告列表失败：', error)
  } finally {
    loading.value = false
  }
}

const handleSearch = () => {
  pageInfo.value.pageNum = 1
  getReportList()
}

const handleReset = () => {
  pageInfo.value.pageNum = 1
  getReportList()
}

const handleSizeChange = (size) => {
  pageInfo.value.pageSize = size
  pageInfo.value.pageNum = 1
  getReportList()
}

const handleCurrentChange = (page) => {
  pageInfo.value.pageNum = page
  getReportList()
}

const handlePriceLibrary = (row) => {
  currentPriceRow.value = row
  priceDialogVisible.value = true
}

const handlePriceConfirm = async ({ row }) => {
  row.priceSetFlag = true
  await getReportList()
}

const handleDownloadSettlement = (row) => {
  if (!hasSettlementReport(row)) return
  ElMessage.success(`下载工程结算报告：${row.projectName}`)
}

const handleDownloadAcceptance = (row) => {
  if (!hasAcceptanceReport(row)) return
  ElMessage.success(`下载工程验收报告：${row.projectName}`)
}

const handleGenerateReport = (row) => {
  if (hasGeneratedReport(row)) {
    ElMessage.info(`重新生成报告：${row.projectName}`)
  } else {
    ElMessage.info(`一键生成报告：${row.projectName}`)
  }
}

onMounted(() => {
  getReportList()
})
</script>

<style scoped>
.report-generate-page {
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

.price-set {
  color: #67c23a;
}

.price-not-set {
  color: #e6a23c;
}

.report-download-btn {
  color: #409eff;
}

.action-buttons {
  display: flex;
  justify-content: center;
  gap: 4px;
}

:deep(.el-button .el-icon) {
  margin-right: 4px;
}

:deep(.el-button.is-disabled) {
  color: #c0c4cc;
}
</style>