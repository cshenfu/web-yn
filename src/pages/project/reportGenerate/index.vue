<template>
    <div class="report-generate-page">
      <SearchBar
        v-model="searchParams"
        @search="handleSearch"
        @reset="handleReset"
      >
        <template #default="{ form }">
          <el-form-item label="负责人">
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
  
          <el-form-item label="所属区域">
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
  
          <el-form-item label="项目名称">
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
          <div class="price-switch">
            <span class="switch-label">默认价格库设计</span>
            <el-switch v-model="useDefaultPriceLibrary" />
          </div>
        </template>
      </SearchBar>
  
      <div class="table-card">
        <el-table
          :data="reportList"
          stripe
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
                <el-button
                  link
                  type="primary"
                  :disabled="!row.hasReport"
                  @click="handlePriceLibrary(row)"
                >
                  设置
                </el-button>
              </template>
  
              <template v-else-if="column.slot === 'settlementReport'">
                <el-button
                  link
                  type="primary"
                  :disabled="!row.hasSettlementReport"
                  @click="handleDownloadSettlement(row)"
                >
                  <el-icon>
                    <Download v-if="row.hasSettlementReport" />
                  </el-icon>
                  <span>
                    {{ row.hasSettlementReport ? '下载报告' : '待生成' }}
                  </span>
                </el-button>
              </template>
  
              <template v-else-if="column.slot === 'acceptanceReport'">
                <el-button
                  link
                  type="primary"
                  :disabled="!row.hasAcceptanceReport"
                  @click="handleDownloadAcceptance(row)"
                >
                  <el-icon>
                    <Download v-if="row.hasAcceptanceReport" />
                  </el-icon>
                  <span>
                    {{ row.hasAcceptanceReport ? '下载报告' : '待生成' }}
                  </span>
                </el-button>
              </template>
  
              <template v-else-if="column.slot === 'action'">
                <el-button
                  link
                  type="primary"
                  @click="handleGenerateReport(row)"
                >
                  {{ row.hasReport ? '重新生成' : '一键生成' }}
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
  import { Download } from '@element-plus/icons-vue'
  import { ElMessage } from 'element-plus'
  import SearchBar from '@/components/searchBar/index.vue'
  import { reportTableColumns } from './reportList'
  
  defineOptions({
    name: 'reportGenerate'
  })
  
  const useDefaultPriceLibrary = ref(true)
  
  const searchParams = ref({
    manager: '',
    areaCode: [],
    projectName: ''
  })
  
  const pageInfo = ref({
    pageNum: 1,
    pageSize: 10,
    total: 0
  })
  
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
              regionCode: '420106'
            },
            {
              regionName: '洪山区',
              regionCode: '420111'
            }
          ]
        }
      ]
    },
    {
      regionName: '内蒙古自治区',
      regionCode: '150000',
      subList: [
        {
          regionName: '包头市',
          regionCode: '150200'
        }
      ]
    },
    {
      regionName: '甘肃省',
      regionCode: '620000',
      subList: [
        {
          regionName: '酒泉市',
          regionCode: '620900'
        }
      ]
    }
  ])
  
  const allReportList = ref([
    {
      id: 1,
      projectName: '湖北武汉风电场一期项目',
      location: '湖北武汉',
      areaCode: '420100',
      manager: '张三',
      finishDate: '2026-08-30',
      hasReport: true,
      hasSettlementReport: true,
      hasAcceptanceReport: true
    },
    {
      id: 2,
      projectName: '内蒙古包头风电施工项目',
      location: '内蒙古包头',
      areaCode: '150200',
      manager: '李四',
      finishDate: '2026-10-30',
      hasReport: false,
      hasSettlementReport: false,
      hasAcceptanceReport: false
    },
    {
      id: 3,
      projectName: '甘肃酒泉风电场建设项目',
      location: '甘肃酒泉',
      areaCode: '620900',
      manager: '王五',
      finishDate: '2026-09-30',
      hasReport: true,
      hasSettlementReport: true,
      hasAcceptanceReport: false
    }
  ])
  
  const reportList = ref([])
  
  const getSelectedAreaCode = () => {
    const areaCode = searchParams.value.areaCode || []
    return areaCode.length ? areaCode[areaCode.length - 1] : ''
  }
  
  const getReportList = () => {
    const params = searchParams.value
  
    const query = {
      manager: params.manager,
      areaCode: getSelectedAreaCode(),
      projectName: params.projectName,
      useDefaultPriceLibrary: useDefaultPriceLibrary.value,
      pageNum: pageInfo.value.pageNum,
      pageSize: pageInfo.value.pageSize
    }
  
    console.log('报告生成查询参数：', query)
  
    let list = [...allReportList.value]
  
    if (query.manager) {
      list = list.filter((item) => item.manager === query.manager)
    }
  
    if (query.areaCode) {
      list = list.filter((item) => item.areaCode === query.areaCode)
    }
  
    if (query.projectName) {
      list = list.filter((item) => item.projectName.includes(query.projectName))
    }
  
    pageInfo.value.total = list.length
  
    const start = (pageInfo.value.pageNum - 1) * pageInfo.value.pageSize
    const end = start + pageInfo.value.pageSize
  
    reportList.value = list.slice(start, end)
  
    /*
      后面接真实接口时，换成：
  
      getReportListApi(query).then((res) => {
        reportList.value = res.data.records
        pageInfo.value.total = res.data.total
      })
    */
  }
  
  const handleSearch = () => {
    pageInfo.value.pageNum = 1
    getReportList()
  }
  
  const handleReset = () => {
    pageInfo.value.pageNum = 1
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
    ElMessage.info(`设置单价库：${row.projectName}`)
  }
  
  const handleDownloadSettlement = (row) => {
    if (!row.hasSettlementReport) return
    ElMessage.success(`下载工程结算报告：${row.projectName}`)
  }
  
  const handleDownloadAcceptance = (row) => {
    if (!row.hasAcceptanceReport) return
    ElMessage.success(`下载工程验收报告：${row.projectName}`)
  }
  
  const handleGenerateReport = (row) => {
    if (row.hasReport) {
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
  
  .price-switch {
    height: 32px;
    display: flex;
    align-items: center;
    gap: 10px;
    white-space: nowrap;
  }
  
  .switch-label {
    font-size: 14px;
    color: #303133;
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
  
  :deep(.el-button.is-disabled) {
    color: #c0c4cc;
  }
  </style>