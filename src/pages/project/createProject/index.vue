<template>
  <div class="create-project-page">
    <div class="form-panel map-side-panel" :class="{ collapsed: isCollapsed }">
      <button class="collapse-btn" @click="toggleCollapse">
        <el-icon>
          <ArrowLeft v-if="!isCollapsed" />
          <ArrowRight v-else />
        </el-icon>
      </button>

      <template v-if="!isCollapsed">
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

             <!-- 参建单位 -->
             <el-form-item label="参建单位">
               <div class="participating-unit-editor">
                 <el-table
                   :data="formData.participatingUnits"
                   border
                   class="participating-unit-table"
                 >
                   <el-table-column label="单位名称" min-width="150">
                     <template #default="{ row }">
                       <el-input
                         v-model="row.unitName"
                         placeholder="请输入单位名称"
                         maxlength="100"
                       />
                     </template>
                   </el-table-column>
                   <el-table-column label="承担工作范围" min-width="180">
                     <template #default="{ row }">
                       <el-input
                         v-model="row.workScope"
                         placeholder="请输入承担工作范围"
                         maxlength="200"
                       />
                     </template>
                   </el-table-column>
                   <el-table-column label="备注" min-width="140">
                     <template #default="{ row }">
                       <el-input
                         v-model="row.remark"
                         placeholder="请输入备注"
                         maxlength="200"
                       />
                     </template>
                   </el-table-column>
                   <el-table-column width="52" align="center">
                     <template #default="scope">
                       <el-button
                         v-if="scope.$index > 0"
                         link
                         class="remove-unit-btn"
                         aria-label="删除参建单位"
                         @click="removeParticipatingUnit(scope.$index)"
                       >
                         <span class="remove-unit-icon">−</span>
                       </el-button>
                     </template>
                   </el-table-column>
                 </el-table>

                 <el-button
                   link
                   type="primary"
                   class="add-unit-btn"
                   @click="addParticipatingUnit"
                 >
                   <el-icon><Plus /></el-icon>
                   添加行
                 </el-button>
               </div>
             </el-form-item>

            <div class="form-actions">
              <el-button @click="goBack">取消</el-button>
              <el-button type="primary" :loading="saving" @click="handleSave">
                保存
              </el-button>
            </div>
          </el-form>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ArrowLeft, ArrowRight, Plus } from '@element-plus/icons-vue'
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
const { resizeMapViewSoon } = useSharedCesiumMap()
const areaContent = ref(null)
const fjContent = ref(null)
const userName = sessionStorage.getItem('userName')

// ─── 状态 ────────────────────────────────────────────────
const formRef    = ref(null)
const isCollapsed = ref(false)
const saving      = ref(false)
const loadingDetail = ref(false) // 详情加载状态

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
  projectDate:       '',
  description:       '',
  participatingUnits: [
    { unitName: '', workScope: '', remark: '' },
  ],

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

const createParticipatingUnit = () => ({
  unitName: '',
  workScope: '',
  remark: '',
})

const addParticipatingUnit = () => {
  const lastUnit = formData.participatingUnits[formData.participatingUnits.length - 1]
  if (!lastUnit.unitName.trim() || !lastUnit.workScope.trim()) {
    ElMessage.warning('请先填写上一行的单位名称和承担工作范围')
    return
  }
  formData.participatingUnits.push(createParticipatingUnit())
}

const removeParticipatingUnit = (index) => {
  if (index > 0) formData.participatingUnits.splice(index, 1)
}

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
  console.log(parsedData)
  if (!parsedData) return
  formData.areaRangeParsedData = parsedData
  areaContent.value = JSON.stringify(thinningCoordinate(parsedData.features[0].coordinates))
  console.log(areaContent.value)
  displayAreaRangeOnMap(parsedData)
  ElMessage.success(`场区范围解析完成，共 ${parsedData.features.length} 个要素`)

  // ✅ 如果已有风机数据，自动重新校验
  if (formData.fanCoordinateParsedData) {
    const result = validateFanPointsInArea(parsedData, formData.fanCoordinateParsedData)
    if (result.valid) {
      ElMessage.success(`原有 ${result.total} 个风机点位已通过新场区范围验证 ✓`)
    } else {
      // 校验失败：清空风机数据，要求重新上传
      formData.fanCoordinateFile       = null
      formData.fanCoordinateParsedData = null
      const preview = result.outsidePoints.slice(0, 3).join('、')
      const more    = result.outsidePoints.length > 3
        ? `等 ${result.outsidePoints.length} 个点位` : ''
        ElMessage.error({
          message: `风机点位校验失败：${preview}${more} 不在新场区范围内，请重新上传风机坐标文件`,
          duration: 6000,
        })
    }
  }

  // 识别地区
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

  // ✅ 校验风机点位是否都在场区范围内
  if (formData.areaRangeParsedData) {
    const result = validateFanPointsInArea(formData.areaRangeParsedData, parsedData)
    console.log(result)
    if (!result.valid) {
      // 校验失败：清空刚上传的文件，阻止写入表单
      formData.fanCoordinateFile = null
      const preview = result.outsidePoints.slice(0, 3).join('、')
      const more    = result.outsidePoints.length > 3
        ? `等共 ${result.outsidePoints.length} 个点位` : ''
      // ✅ 正确写法
      ElMessage.error({
        message: `上传失败：${preview}${more} 不在场区范围内，请检查后重新上传`,
        duration: 6000,
      })
      return
    }
  }
  console.log(parsedData)
  // 校验通过，保存解析数据
  formData.fanCoordinateParsedData = parsedData
  fjContent.value = JSON.stringify(parsedData.features)
  console.log(fjContent.value)
  ElMessage.success(`风机坐标校验通过，共 ${parsedData.features.filter(f => f.type === 'Point').length} 个点位`)
}

/**
 * 上传失败
 */
const handleUploadError = (error, file) => {
  ElMessage.error(`文件 ${file.name} 上传失败: ${error.message}`)
}

// ─── 地图展示（TODO：接入 CesiumMap 画场区/风机） ──────────
const displayAreaRangeOnMap = (parsedData) => {
  console.log('展示场区范围:', parsedData)
  // mapRef.value?.addPolygons(parsedData.polygons)
}

const displayFanPointsOnMap = (parsedData) => {
  const points = (parsedData.rows || [])
    .map(row => ({
      name: row['风机编号'] || row['name'] || '未知',
      lng:  parseFloat(row['经度'] || row['longitude'] || 0),
      lat:  parseFloat(row['纬度'] || row['latitude']  || 0),
    }))
    .filter(p => !isNaN(p.lng) && !isNaN(p.lat) && p.lng !== 0)

  console.log('展示风机坐标，共', points.length, '个点')
  // mapRef.value?.addMarkers(points)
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
    formData.participatingUnits = (
      data.buildUnit?.length
        ? data.buildUnit
        : [createParticipatingUnit()]
    ).map(unit => ({
      unitName: unit.unitName || unit.name || '',
      workScope: unit.workScope || unit.scope || '',
      remark: unit.remark || '',
    }))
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
 * 组装提交 payload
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
    projectName:      formData.projectName,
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
    status:       formData.status,
    projectDate:  formData.projectDate  || '',
    files,
    areaContent: areaContent.value,
    fjContent:   fjContent.value,
    buildUnit: formData.participatingUnits
      .filter(unit => unit.unitName.trim() && unit.workScope.trim())
      .map(unit => ({
        unitName: unit.unitName.trim(),
        workScope: unit.workScope.trim(),
        remark: unit.remark.trim(),
      })),
  }
}

/**
 * 保存项目
 */
const handleSave = async () => {
  const hasIncompleteBuildUnit = formData.participatingUnits.some(unit => {
    const hasAnyValue = unit.unitName.trim() || unit.workScope.trim() || unit.remark.trim()
    return hasAnyValue && (!unit.unitName.trim() || !unit.workScope.trim())
  })
  if (hasIncompleteBuildUnit) {
    ElMessage.warning('请完整填写参建单位的单位名称和承担工作范围')
    return
  }

  try {
    await formRef.value.validate()
  } catch {
    return
  }

  const payload = buildPayload()
  console.log('提交参数:', JSON.stringify(payload, null, 2),payload)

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
  transition: transform 0.25s ease;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.form-panel.collapsed {
  transform: translateX(calc(-100% + 0px));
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

.participating-unit-editor {
  width: 100%;
}

.participating-unit-table {
  width: 100%;
}

.participating-unit-table :deep(.el-table__cell) {
  padding: 8px 6px;
}

.participating-unit-table :deep(.cell) {
  padding: 0 6px;
}

.participating-unit-table :deep(.el-input__wrapper) {
  box-shadow: none;
}

.add-unit-btn {
  display: flex;
  margin: 12px 0 0 auto;
}

.remove-unit-btn {
  width: 24px;
  height: 24px;
  padding: 0;
  color: #b8b8b8;
  font-size: 20px;
  line-height: 22px;
}

.remove-unit-btn:hover {
  color: #409eff;
}

.remove-unit-icon {
  display: block;
  width: 16px;
  height: 16px;
  border: 1px solid currentColor;
  border-radius: 50%;
  font-size: 15px;
  line-height: 13px;
}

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