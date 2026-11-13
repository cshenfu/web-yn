<template>
  <div class="create-project-page">
    <div class="form-panel map-side-panel" :class="{ collapsed: isCollapsed }">
      <SideCollapseBtn :collapsed="isCollapsed" @toggle="toggleCollapse" />

      <div class="breadcrumb">
        <span class="breadcrumb-link" @click="goBack">{{ backLabel }}</span>
        <span class="separator">/</span>
        <span>{{ pageTitle }}</span>
      </div>

      <div class="form-wrapper">
        <h2 class="form-title">{{ pageTitle }}</h2>

        <el-form
          ref="formRef"
          :model="formData"
          :rules="formRules"
          label-width="110px"
        >
          <el-form-item label="项目名称" prop="projectName">
            <el-input
              v-model="formData.projectName"
              placeholder="请输入项目名称"
            />
          </el-form-item>

          <el-form-item label="施工工期" prop="constructionPeriod">
            <el-date-picker
              v-model="formData.constructionPeriod"
              type="daterange"
              range-separator="至"
              start-placeholder="开始日期"
              end-placeholder="结束日期"
              value-format="YYYY-MM-DD"
              style="width: 100%"
            />
          </el-form-item>

          <el-form-item label="项目负责人" required>
            <div class="manager-row">
              <el-form-item prop="managerName">
                <el-input
                  v-model="formData.managerName"
                  placeholder="负责人姓名"
                />
              </el-form-item>
              <el-form-item prop="managerPhone">
                <el-input
                  v-model="formData.managerPhone"
                  placeholder="负责人手机号"
                />
              </el-form-item>
            </div>
          </el-form-item>

          <!-- 场区范围 -->
          <el-form-item label="场区范围" prop="areaRangeFile">
            <OmniUploader
              v-model="formData.areaRangeFile"
              accept=".kml,.kmz"
              biz-type="AREA_RANGE"
              hint="支持 kml/kmz 格式，上传后自动识别所属地区"
              button-text="上传场区范围数据"
              :user-name="userName"
              :show-progress="true"
              @success="handleAreaRangeUploadSuccess"
              @remove="handleAreaRangeRemove"
              @error="handleUploadError"
            />
          </el-form-item>

          <!-- 自动识别的省市区（只读展示） -->
          <el-form-item v-if="formData.province" label="所属地区">
            <span class="region-text">
              {{ formData.province }} {{ formData.city }} {{ formData.district }}
            </span>
          </el-form-item>

          <!-- 风机坐标 -->
          <el-form-item label="风机坐标" prop="fanCoordinateFile">
            <OmniUploader
              v-model="formData.fanCoordinateFile"
              accept=".kml,.kmz"
              biz-type="FAN_COORDINATE"
              hint="支持 kml/kmz 格式，需先上传场区范围"
              button-text="上传风机坐标数据"
              :user-name="userName"
              :show-progress="true"
              :disabled="!formData.areaRangeFile"
              @success="handleFanCoordinateUploadSuccess"
              @error="handleUploadError"
            />
          </el-form-item>

          <el-form-item label="项目状态" required>
            <div class="status-time-row">
              <el-form-item prop="status">
                <el-select
                  v-model="formData.status"
                  placeholder="请选择项目状态"
                  style="width: 100%"
                >
                  <el-option
                    v-for="item in statusOptions"
                    :key="item.value"
                    :label="item.label"
                    :value="item.value"
                  />
                </el-select>
              </el-form-item>
              <el-form-item prop="projectDate">
                <el-date-picker
                  v-model="formData.projectDate"
                  type="date"
                  placeholder="请选择时间"
                  value-format="YYYY-MM-DD"
                  style="width: 100%"
                />
              </el-form-item>
            </div>
          </el-form-item>

          <el-form-item label="项目简介" prop="description">
            <el-input
              v-model="formData.description"
              type="textarea"
              :rows="4"
              placeholder="请输入项目简介"
            />
          </el-form-item>

          <!-- 参建单位（固定 4 行，全局统一校验） -->
          <el-form-item label="参建单位" prop="participatingUnits">
            <div class="participating-unit-editor">
              <el-table
                :data="formData.participatingUnits"
                border
                class="participating-unit-table"
              >
                <el-table-column label="单位类型" width="100" align="center">
                  <template #default="{ row }">
                    <span class="unit-type-text">{{ row.unitType }}</span>
                  </template>
                </el-table-column>

                <el-table-column label="单位名称" min-width="150">
                  <template #default="{ row }">
                    <el-input
                      v-model="row.unitName"
                      placeholder="请输入单位名称"
                      maxlength="100"
                    />
                  </template>
                </el-table-column>

                <el-table-column label="承担工作范围" min-width="220">
                  <template #default="{ row }">
                    <el-input
                      v-model="row.workScope"
                      type="textarea"
                      :autosize="{ minRows: 1, maxRows: 4 }"
                      resize="none"
                      placeholder="请输入承担工作范围"
                      maxlength="200"
                    />
                  </template>
                </el-table-column>
              </el-table>
            </div>
          </el-form-item>

          <!-- 新增：设计变更 -->
          <el-form-item label="设计变更" prop="designChange">
            <el-input
              v-model="formData.designChange"
              type="textarea"
              :rows="4"
              placeholder="请输入设计变更内容"
            />
          </el-form-item>

          <div class="form-actions">
            <el-button @click="goBack">取消</el-button>
            <el-button type="primary" :loading="saving" @click="handleSave">
              保存
            </el-button>
          </div>
        </el-form>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref, onMounted, onBeforeUnmount  } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import SideCollapseBtn from '@/components/side-collapse-btn/index.vue'
import { useSharedCesiumMap } from '@/composables/useSharedCesiumMap'
import OmniUploader from '@/components/upload/Upload.vue'
import * as projectApi from '@/api/modules/project'
import * as uploadApi from '@/api/modules/upload'
import { parseKml, parseKmz, parseXlsx } from '@/utils/fileParser'
import { getRegionFromParsedData } from '@/utils/geoUtils'
import { validateFanPointsInArea } from '@/utils/geoValidation'
import * as turf from '@turf/turf';
defineOptions({ name: 'createProject' })

const route  = useRoute()
const router = useRouter()
const { 
  resizeMapViewSoon, 
  drawPreviewArea, 
  drawPreviewFans, 
  clearPreviewGraphics 
} = useSharedCesiumMap()
const areaContent = ref(null)
const fjContent = ref(null)
const userName = sessionStorage.getItem('userName')

// ─── 状态 ────────────────────────────────────────────────
const formRef    = ref(null)
const isCollapsed = ref(false)
const saving      = ref(false)
const loadingDetail = ref(false) // 详情加载状态
// 预览图层 ID
const AREA_LAYER_ID = '__preview_area__'
const FAN_LAYER_ID = '__preview_fans__'

// ─── 计算属性 ─────────────────────────────────────────────
const isEdit    = computed(() => Boolean(route.query.projectId))
const pageTitle = computed(() =>
  isEdit.value ? (route.query.projectName || '项目详情') : '创建项目'
)
/** 允许返回的来源页，query.from 不在其中时回到项目管理 */
const BACK_ROUTE_LABELS = {
  '/projectOverview': '项目总览',
  '/projectManage': '项目管理',
}
const backPath = computed(() =>
  BACK_ROUTE_LABELS[route.query.from] ? route.query.from : '/projectManage'
)
const backLabel = computed(() => BACK_ROUTE_LABELS[backPath.value])

// ─── 枚举 ─────────────────────────────────────────────────
const statusOptions = [
  { value: 'PENDING',     label: '待启动' },
  { value: 'IN_PROGRESS', label: '施工中' },
  { value: 'SUSPENDED',   label: '暂停中' },
  { value: 'COMPLETED',   label: '已完工' },
]

// fileType 字符串 → 后端整数映射
const FILE_TYPE_MAP = {
  AREA_RANGE:     1,
  FAN_COORDINATE: 2,
}

// ─── 参建单位固定模板 ──────────────────────────────────────
const PARTICIPATING_UNIT_PRESET = [
  { unitType: '建设单位', workScope: '风电场投资，建设，运行。' },
  { unitType: '设计单位', workScope: '勘察设计单位。' },
  { unitType: '监理单位', workScope: '项目施工监理含水环保监理。' },
  { unitType: '施工单位', workScope: '除集电线路工程外的项目施工，部分设备。' },
]

/** 生成 4 行固定参建单位（单位名称默认为空） */
const createParticipatingUnits = () =>
  PARTICIPATING_UNIT_PRESET.map(({ unitType, workScope }) => ({
    unitType,
    unitName: '',
    workScope,
    remark: '',
  }))

/** 详情回显：按单位类型匹配，匹配不到再按索引兜底 */
const mergeBuildUnits = (list = []) => {
  const rows = createParticipatingUnits()
  if (!Array.isArray(list) || list.length === 0) return rows

  list.forEach((unit, index) => {
    const type = unit.unitType || unit.type || ''
    const target = rows.find(row => row.unitType === type) || rows[index]
    if (!target) return
    target.unitName = unit.unitName || unit.name || target.unitName
    target.workScope = unit.workScope || unit.scope || target.workScope
    target.remark = unit.remark || ''
  })

  return rows
}

// 自定义表格校验规则：统一抛错 "请完善表格数据"
const validateParticipatingUnits = (rule, value, callback) => {
  if (!value || !value.length) {
    callback(new Error('请完善表格数据'))
    return
  }
  const isValid = value.every(unit => unit.unitName?.trim() && unit.workScope?.trim())
  if (!isValid) {
    callback(new Error('请完善表格数据'))
  } else {
    callback()
  }
}

// ─── 表单数据 ──────────────────────────────────────────────
const formData = reactive({
  projectName:       route.query.projectName || '',
  constructionPeriod: [],   // UI 用，提交时拆成 startDate/endDate
  managerName:       '',
  managerPhone:      '',
  managerId:         null,
  areaRangeFile:     null,  // OmniUploader 的 fileDto
  fanCoordinateFile: null,  // OmniUploader 的 fileDto
  status:            '',
  projectDate:       '',    // UI 用，接口文档暂无对应字段
  description:       '',    // 项目简介
  designChange:      '',    // 设计变更（接口文档中暂无，后端确认后可删）
  participatingUnits: createParticipatingUnits(),

  // 解析后数据（地图展示用）
  areaRangeParsedData:    null,
  fanCoordinateParsedData: null,

  // 地理信息（上传场区文件后自动回填）
  province:     '',   // 省名称（仅展示）
  city:         '',   // 市名称（仅展示）
  district:     '',   // 区名称（仅展示）
  provinceCode: '',   // 省行政区划码（提交给后端）
  cityCode:     '',   // 市行政区划码（提交给后端）
  districtCode: '',   // 区行政区划码（提交给后端）
  longitude:    null,
  latitude:     null,
  address:      '',
  projectLocalPath: '',
})

// ─── 表单校验规则 ──────────────────────────────────────────
const formRules = {
  projectName: [
    { required: true, message: '请输入项目名称', trigger: 'blur' },
  ],
  constructionPeriod: [
    { required: true, message: '请选择施工工期', trigger: 'change' },
  ],
  managerName: [
    { required: true, message: '请输入负责人姓名', trigger: 'blur' },
  ],
  managerPhone: [
    { required: true, message: '请输入负责人手机号', trigger: 'blur' },
    { pattern: /^1[3-9]\d{9}$/, message: '请输入正确的手机号', trigger: 'blur' },
  ],
  areaRangeFile: [
    { required: true, message: '请上传场区范围数据', trigger: 'change' },
  ],
  fanCoordinateFile: [
    { required: true, message: '请上传风机坐标数据', trigger: 'change' },
  ],
  status: [
    { required: true, message: '请选择项目状态', trigger: 'change' },
  ],
  projectDate: [
    { required: true, message: '请选择时间', trigger: 'change' },
  ],
  participatingUnits: [
    { validator: validateParticipatingUnits, trigger: 'blur' }
  ]
}

//-----抽稀区域-----------------------------------------------
const thinningCoordinate = (pointList) => {
  if (!pointList || pointList.length <= 50) return pointList; // 点数少不抽稀
  
  try {
    // 转 turf 多边形格式
    const coords = pointList.map(p => [p.lng, p.lat]);
    const polygon = turf.polygon([coords]);

    // 抽稀（tolerance 越大删得越多，0.00005 是最优平衡）
    const simplified = turf.simplify(polygon, {
      tolerance: 0.00005,
      highQuality: false
    });

    // 转回原始结构
    return simplified.geometry.coordinates[0].map(coord => ({
      lng: coord[0],
      lat: coord[1]
    }));
  } catch (e) {
    console.warn('坐标抽稀失败，使用原始数据', e);
    return pointList;
  }
};

// ─── 导航 ──────────────────────────────────────────────────
const toggleCollapse  = () => {
  isCollapsed.value = !isCollapsed.value
  resizeMapViewSoon()
}
/**
 * 返回进入本页前的来源页（项目总览或项目管理）。
 *
 * @returns {void}
 */
const goBack = () => router.push(backPath.value)

// ─── 上传回调 ──────────────────────────────────────────────

const handleAreaRangeUploadSuccess = async (fileDto, originalFile) => {
  formRef.value?.clearValidate('areaRangeFile')

  const ext = originalFile.name.split('.').pop().toLowerCase()
  let parsedData = null

  try {
    if (ext === 'kml')      parsedData = await parseKml(originalFile)
    else if (ext === 'kmz') parsedData = await parseKmz(originalFile)
  } catch (err) {
    ElMessage.warning(`文件解析失败: ${err.message}，但文件已上传成功`)
    return
  }
  console.log('场区解析结果:', parsedData)

  if (!parsedData) return
  
  // 1. 保存数据
  formData.areaRangeParsedData = parsedData
  areaContent.value = JSON.stringify(thinningCoordinate(parsedData.features[0].coordinates))
  
  // 2. 👇 调用地图展示（画场区多边形）
  displayAreaRangeOnMap(parsedData)
  
  ElMessage.success(`场区范围解析完成，共 ${parsedData.features.length} 个要素`)

  // 3. 如果已有风机数据，自动重新校验
  if (formData.fanCoordinateParsedData) {
    const result = validateFanPointsInArea(parsedData, formData.fanCoordinateParsedData)
    if (result.valid) {
      ElMessage.success(`原有 ${result.total} 个风机点位已通过新场区范围验证 ✓`)
    } else {
      // 校验失败：清空风机数据，要求重新上传
      formData.fanCoordinateFile       = null
      formData.fanCoordinateParsedData = null
      // 👇 如果风机被清空了，也要同步清理地图上的风机（可选，依业务而定，建议清理）
      // drawPreviewFans([]) 或者 clearPreviewGraphics() 看你的需求
      
      const preview = result.outsidePoints.slice(0, 3).join('、')
      const more    = result.outsidePoints.length > 3
        ? `等 ${result.outsidePoints.length} 个点位` : ''
      ElMessage.error({
        message: `风机点位校验失败：${preview}${more} 不在新场区范围内，请重新上传风机坐标文件`,
        duration: 6000,
      })
    }
  }

  // 4. 识别地区
  try {
    const region = await getRegionFromParsedData(parsedData)
    formData.province     = region.province
    formData.city         = region.city
    formData.district     = region.district
    formData.provinceCode = region.provinceCode
    formData.cityCode     = region.cityCode
    formData.districtCode = region.districtCode
    formData.longitude    = region.longitude
    formData.latitude     = region.latitude
    formData.address      = region.province + region.city + region.district
  } catch (err) {
    console.warn('地区识别失败:', err)
    ElMessage.warning('地区自动识别失败，请手动填写')
  }
}

// 场区范围删除
const handleAreaRangeRemove = () => {
  // 清空自动识别的地区信息
  formData.province     = ''
  formData.city         = ''
  formData.district     = ''
  formData.provinceCode = ''
  formData.cityCode     = ''
  formData.districtCode = ''
  formData.longitude    = null
  formData.latitude     = null
  formData.address      = ''
  formData.areaRangeParsedData = null

  // 注意：fanCoordinateParsedData 保留，等重新上传场区后自动重校验
  // 但把 fanCoordinateFile（表单显示）也一起清掉，避免用户误以为已验证通过
  // 如果业务允许保留文件名显示，可注释下面两行
  formData.fanCoordinateFile = null
  formData.fanCoordinateParsedData = null
  clearPreviewGraphics()
}

// 风机坐标上传成功
const handleFanCoordinateUploadSuccess = async (fileDto, originalFile) => {
  formRef.value?.clearValidate('fanCoordinateFile')

  const ext = originalFile.name.split('.').pop().toLowerCase()
  let parsedData = null
  try {
    if (ext === 'kml')      parsedData = await parseKml(originalFile)
    else if (ext === 'kmz') parsedData = await parseKmz(originalFile)
  } catch (err) {
    ElMessage.warning(`文件解析失败: ${err.message}，但文件已上传成功`)
    return
  }

  if (!parsedData) return

  // 1. 校验风机点位是否都在场区范围内
  if (formData.areaRangeParsedData) {
    const result = validateFanPointsInArea(formData.areaRangeParsedData, parsedData)
    console.log('风机点位校验结果:', result)
    if (!result.valid) {
      // 校验失败：清空刚上传的文件，阻止写入表单
      formData.fanCoordinateFile = null
      const preview = result.outsidePoints.slice(0, 3).join('、')
      const more    = result.outsidePoints.length > 3
        ? `等共 ${result.outsidePoints.length} 个点位` : ''
      ElMessage.error({
        message: `上传失败：${preview}${more} 不在场区范围内，请检查后重新上传`,
        duration: 6000,
      })
      return
    }
  }
  
  console.log('风机解析结果:', parsedData)
  
  // 2. 校验通过，保存解析数据
  formData.fanCoordinateParsedData = parsedData
  fjContent.value = JSON.stringify(parsedData.features)
  
  // 3. 👇 调用地图展示（画风机图标）
  displayFanPointsOnMap(parsedData)
  
  ElMessage.success(`风机坐标校验通过，共 ${parsedData.features.filter(f => f.type === 'Point').length} 个点位`)
}

/**
 * 上传失败
 */
const handleUploadError = (error, file) => {
  ElMessage.error(`文件 ${file.name} 上传失败: ${error.message}`)
}

// ─── 地图展示 ──────────
const displayAreaRangeOnMap = (parsedData) => {
  if (!parsedData?.features?.[0]?.coordinates) return
  drawPreviewArea(parsedData.features[0].coordinates)
}

const displayFanPointsOnMap = (parsedData) => {
  if (parsedData?.features) {
    drawPreviewFans(parsedData.features)
  }
}

// ─── 加载项目详情 ────────────────────────
const getProjectDetail = async () => {
  const projectId = route.query.projectId
  if (!projectId) return

  loadingDetail.value = true
  try {
    const res = await projectApi.getProjectDetail(projectId)
    if (res.code !== 200) {
      ElMessage.error(res.msg || '获取项目详情失败')
      return
    }
    const data = res.data

    // 日期数组格式化 [2026,5,1] → 2026-05-01
    const formatDateArray = (dateArr) => {
      if (!dateArr || !Array.isArray(dateArr)) return ''
      const [year, month, day] = dateArr
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    }

    const startDate = formatDateArray(data.startDate)
    const endDate = formatDateArray(data.endDate)
    const statusDate = formatDateArray(data.statusStartDate)

    // 基础表单回填
    formData.projectName = data.projectName || ''
    formData.constructionPeriod = [startDate, endDate]
    formData.managerName = data.managerName || ''
    formData.managerPhone = data.managerPhone || ''
    formData.managerId = data.managerId || null
    formData.status = data.status || ''
    formData.projectDate = statusDate || ''
    formData.description = data.description || ''
    formData.designChange = data.designChange || '' // 若后端返回该字段则回显
    formData.participatingUnits = mergeBuildUnits(data.buildUnit)
    formData.projectLocalPath = data.projectLocalPath || ''
    formData.address = data.address || ''
    formData.longitude = data.longitude
    formData.latitude = data.latitude

    // 行政区划码
    formData.provinceCode = data.province || ''
    formData.cityCode = data.city || ''
    formData.districtCode = data.district || ''

    // --- ✅ 最终版：编辑回显 → 获取URL → 转File → 调用原有解析方法（不报错）---
    if (data.fileList && data.fileList.length > 0) {
      for (const file of data.fileList) {
        try {
          // 1. 获取临时URL
          const urlRes = await uploadApi.getTempUrl(file.filePath)
          const fileUrl = urlRes.data || ''

          // 2. 构建DTO并回填
          const fileDto = {
            fileType: file.fileType === 1 ? 'AREA_RANGE' : 'FAN_COORDINATE',
            fileName: file.fileName + '.' + file.fileSuffix,
            filePath: file.filePath,
            url: fileUrl,
          }

          if (file.fileType === 1) {
            formData.areaRangeFile = fileDto
          } else if (file.fileType === 2) {
            formData.fanCoordinateFile = fileDto
          }

          // 3. 通过URL获取真实文件 → 传给解析方法（不报错）
          const response = await fetch(fileUrl)
          const blob = await response.blob()
          const realFile = new File([blob], fileDto.fileName, { type: blob.type })

          // 4. 调用你原来的上传成功方法（完全一样，不报错）
          if (file.fileType === 1) {
            await handleAreaRangeUploadSuccess(fileDto, realFile)
          }
          if (file.fileType === 2) {
            await handleFanCoordinateUploadSuccess(fileDto, realFile)
          }

        } catch (err) {
          console.warn('编辑回显文件解析失败：', err)
        }
      }
    }

    ElMessage.success('项目数据加载成功')
  } catch (e) {
    console.error('获取项目详情失败：', e)
    ElMessage.error('获取项目详情失败，请重试')
  } finally {
    loadingDetail.value = false
  }
}

// ─── 提交 ──────────────────────────────────────────────────

/**
 * 将 OmniUploader fileDto 转换为后端 ProjectFileDTO 格式
 */
const toProjectFileDTO = (fileDto) => {
  if (!fileDto) return null

  const dotIndex  = fileDto.fileName.lastIndexOf('.')
  const fileSuffix = dotIndex !== -1 ? fileDto.fileName.slice(dotIndex + 1) : ''
  const fileName   = dotIndex !== -1 ? fileDto.fileName.slice(0, dotIndex) : fileDto.fileName

  return {
    filePath:   fileDto.filePath,
    fileSuffix,
    fileName,
    fileType: FILE_TYPE_MAP[fileDto.fileType] ?? 0,
  }
}

/**
 * 组装提交 payload（完全对齐接口文档）
 */
const buildPayload = () => {
  const [startDate = '', endDate = ''] = formData.constructionPeriod || []
  const userId = sessionStorage.getItem('userId')
  const files = [
    toProjectFileDTO(formData.areaRangeFile),
    toProjectFileDTO(formData.fanCoordinateFile),
  ].filter(Boolean)

  return {
    id: route.query.projectId || undefined, // 编辑时带上ID
    projectName:      formData.projectName || '',
    projectLocalPath: formData.projectLocalPath || '',
    province:         formData.provinceCode     || '',
    city:             formData.cityCode         || '',
    district:         formData.districtCode     || '',
    address:          formData.address          || '',
    longitude:        formData.longitude,
    latitude:         formData.latitude,
    startDate,
    endDate,
    managerId:    userId,
    managerName:  formData.managerName,
    managerPhone: formData.managerPhone,
    description:  formData.description  || '',
    designChange: formData.designChange || '', // 注意：接口文档中暂无该字段，如后端忽略则无碍，若报错请删除
    status:       formData.status,
    files,
    areaContent: areaContent.value,
    fjContent:   fjContent.value,
    buildUnit: formData.participatingUnits.map(unit => ({
      unitType:  unit.unitType,
      unitName:  unit.unitName.trim(),
      workScope: unit.workScope.trim(),
      remark:    unit.remark.trim(),
    })),
  }
}

/**
 * 保存项目
 */
const handleSave = async () => {
  try {
    await formRef.value.validate()
  } catch {
    return
  }

  const payload = buildPayload()
  console.log('提交参数:', JSON.stringify(payload, null, 2), payload)

  saving.value = true
  try {
    // 编辑 / 新建 自动判断
    if (isEdit.value) {
      await projectApi.updateProject(payload)
    } else {
      await projectApi.createProject(payload)
    }
    
    ElMessage.success(isEdit.value ? '项目保存成功' : '项目创建成功')
    goBack()
  } catch (e) {
    console.error('保存失败:', e)
    ElMessage.error(e?.message || '保存失败，请重试')
  } finally {
    saving.value = false
  }
}

// ─── 初始化 ─────────────────────────────────────────────────
onMounted(async () => {
  // 编辑模式：自动加载详情
  if (isEdit.value) {
    await getProjectDetail()
  }
})

// 在文件最底部 onMounted 旁边加上：
onBeforeUnmount(() => {
  // 离开页面时，清空刚才画在底图上的预览图层，避免影响别的页面
  clearPreviewGraphics()
})
</script>

<style scoped>
/* 样式保持不变 */
.create-project-page {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: clip;
  pointer-events: none;
  background: transparent;
}

.form-panel {
  pointer-events: auto;
  position: absolute;
  left: 0;
  top: 0;
  z-index: 20;
  width: 750px;
  height: 100%;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 4px 0 18px rgba(0, 0, 0, 0.14);
  transition: transform 0.25s ease, box-shadow 0.25s ease;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}
.form-panel.collapsed {
  transform: translateX(-100%);
  box-shadow: none;
}

.breadcrumb {
  flex: 0 0 52px; 
  height: 52px;
  padding: 0 28px;
  display: flex;
  align-items: center;
  font-size: 14px;
  color: #606266;
  box-sizing: border-box;
}

.breadcrumb-link {
  color: #acacac;
  cursor: pointer;
}
.breadcrumb-link:hover { color: black; }

.separator {
  margin: 0 8px;
  color: #c0c4cc;
}

.form-wrapper {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  width: 72%;
  max-width: 620px;
  min-width: 460px;
  margin: 0 auto;
  padding: 36px 0 24px;
}

/* ─── 参建单位表格 ─────────────────────────────────────── */
.participating-unit-editor {
  width: 100%;
}

.participating-unit-table {
  width: 100%;
}

/* 单元格留白收紧 */
.participating-unit-table :deep(.el-table__cell) {
  padding: 4px 6px;
}

.participating-unit-table :deep(.cell) {
  padding: 0 2px;
}

.unit-type-text {
  color: #303133;
  font-size: 14px;
  white-space: nowrap;
}

/* 输入视觉无感：强制去掉边框、阴影、背景色 */
.participating-unit-table :deep(.el-input__wrapper) {
  padding: 0;
  background-color: transparent;
  box-shadow: none !important;
}

.participating-unit-table :deep(.el-input__wrapper.is-focus),
.participating-unit-table :deep(.el-input__wrapper:hover) {
  box-shadow: none !important;
  background-color: transparent;
}

.participating-unit-table :deep(.el-textarea__inner) {
  padding: 0;
  background-color: transparent;
  box-shadow: none !important;
  resize: none;
  line-height: 1.5;
  font-family: inherit;
}

.participating-unit-table :deep(.el-textarea__inner:focus),
.participating-unit-table :deep(.el-textarea__inner:hover) {
  box-shadow: none !important;
  background-color: transparent;
}

/* ─── 其他 ─────────────────────────────────────────────── */
.form-title {
  margin: 0 0 28px;
  text-align: center;
  font-size: 22px;
  font-weight: 600;
  color: #303133;
}

.manager-row {
  width: 100%;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.manager-row :deep(.el-form-item) { margin-bottom: 0; }

.form-actions {
  margin-top: 34px;
  display: flex;
  justify-content: center;
  gap: 16px;
}

.status-time-row {
  width: 100%;
  display: grid;
  grid-template-columns: 180px 1fr;
  gap: 12px;
}

.status-time-row :deep(.el-form-item) { margin-bottom: 0; }
</style>