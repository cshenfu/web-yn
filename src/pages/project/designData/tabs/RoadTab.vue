<template>
  <div>
    <!-- 施工图纸 -->
    <div class="section-block">
      <div class="section-title">
        <span class="title-bar"></span>
        施工图纸
      </div>
      <el-form label-width="110px">
        <el-form-item label="道路图纸">
          <OmniUploader
            v-model="constructionFiles"
            :max-count="5"
            accept=".dwg,.pdf,.docx,.jpg,.png"
            biz-type="施工图纸"
            button-text="点击上传"
            :user-name="userName"
            :show-progress="true"
            @start="() => isUploading = true"
            @end="() => isUploading = false"
            @error="handleUploadError"
          />
          <div class="upload-hint">
            支持dwg,pdf,docx,jpg,png格式（最多上传5个，每个最大100M）
          </div>
        </el-form-item>
      </el-form>
    </div>

    <!-- 关键数据 -->
    <div class="section-block">
      <div class="section-title">
        <span class="title-bar"></span>
        关键数据
      </div>

      <el-form ref="keyDataFormRef" :model="keyDataForm" label-width="110px">
        <el-form-item label="道路类型" prop="roadTypeChecked" :rules="roadTypeRules">
          <el-checkbox-group v-model="keyDataForm.roadTypeChecked">
            <el-checkbox
              v-for="type in roadTypeOptions"
              :key="type"
              :label="type"
            >
              {{ type }}
            </el-checkbox>
          </el-checkbox-group>
        </el-form-item>
      </el-form>

      <!-- 新建场内道路 / 新建进站道路 / 改扩建道路 -->
      <template v-for="type in mainRoadTypes" :key="type">
        <div
          v-if="keyDataForm.roadTypeChecked.includes(type)"
          class="road-sub-form"
        >
          <div class="road-sub-title">{{ type }}</div>

          <el-form :model="mainRoadForms[type]" label-width="140px">
            <div class="width-row">
              <el-form-item label="路面宽度" required>
                <el-input v-model="mainRoadForms[type].roadWidth" placeholder="请输入">
                  <template #append>m</template>
                </el-input>
              </el-form-item>
              <el-form-item label="路基宽度" required>
                <el-input v-model="mainRoadForms[type].baseWidth" placeholder="请输入">
                  <template #append>m</template>
                </el-input>
              </el-form-item>
            </div>

            <!-- 道路中心线 -->
            <el-form-item label="道路中心线" required>
              <OmniUploader
                v-model="mainRoadForms[type].centerLineModel"
                accept=".kml,.kmz"
                biz-type="道路中心线"
                button-text="点击上传"
                :user-name="userName"
                :show-progress="true"
                @start="() => isUploading = true"
                @end="() => isUploading = false"
                @success="roadHandlers[type].centerLineSuccess"
                @remove="roadHandlers[type].centerLineRemove"
                @error="handleUploadError"
              />
              <div class="upload-hint">支持kml/kmz格式（须有道路编号）</div>
            </el-form-item>

            <!-- 路面纵断高程海拔 -->
            <el-form-item label="路面纵断高程海拔">
              <OmniUploader
                v-model="mainRoadForms[type].elevationModel"
                accept=".xlsx,.kml,.kmz"
                biz-type="路面纵断高程海拔"
                button-text="点击上传"
                :user-name="userName"
                :show-progress="true"
                @start="() => isUploading = true"
                @end="() => isUploading = false"
                @success="roadHandlers[type].elevationSuccess"
                @remove="roadHandlers[type].elevationRemove"
                @error="handleUploadError"
              />
              <div class="upload-hint">
                支持xlsx,kml/kmz格式，xlsx请
                <span class="download-link" @click="handleDownloadTemplate('elevation')">下载数据模板</span>
              </div>
            </el-form-item>

            <!-- 土石方量 -->
            <el-form-item label="土石方量" required>
              <OmniUploader
                v-model="mainRoadForms[type].earthworkModel"
                accept=".xlsx"
                biz-type="土石方量"
                button-text="点击上传"
                :user-name="userName"
                :show-progress="true"
                @start="() => isUploading = true"
                @end="() => isUploading = false"
                @success="roadHandlers[type].earthworkSuccess"
                @remove="roadHandlers[type].earthworkRemove"
                @error="handleUploadError"
              />
              <div class="upload-hint">
                支持xlsx格式，请
                <span class="download-link" @click="handleDownloadTemplate('earthwork')">下载数据模板</span>
              </div>
            </el-form-item>

            <!-- 施工工序 -->
            <el-form-item label="施工工序" required>
              <div class="process-section">
                <div class="process-btn-row">
                  <button
                    v-for="proc in processOptions"
                    :key="proc.key"
                    type="button"
                    class="process-btn"
                    :class="{ disabled: isProcessSelected(type, proc.key) }"
                    :disabled="isProcessSelected(type, proc.key)"
                    @click="addProcess(type, proc)"
                  >
                    {{ proc.key }}
                  </button>
                </div>
                <div class="process-hint">
                  说明：请按照实际扫描的工序选择，系统会按照该工序及顺序计算工程量。
                </div>
                <div v-if="mainRoadForms[type].processes.length" class="process-sequence">
                  <template v-for="(proc, index) in mainRoadForms[type].processes" :key="index">
                    <span v-if="index > 0" class="arrow">→</span>
                    <span class="process-tag">
                      {{ proc.key }}
                      <template v-if="proc.needThickness">
                        （厚度
                        <el-input
                          v-model="proc.thickness"
                          size="small"
                          placeholder="0"
                          style="width: 56px; margin: 0 4px"
                        />
                        mm）
                      </template>
                      <el-icon
                        class="remove-process"
                        @click="removeProcess(type, index)"
                      ><Close /></el-icon>
                    </span>
                  </template>
                </div>
              </div>
            </el-form-item>
          </el-form>
        </div>
      </template>

      <!-- 检修道路 -->
      <div
        v-if="keyDataForm.roadTypeChecked.includes('检修道路')"
        class="road-sub-form"
      >
        <div class="road-sub-title">检修道路</div>
        <el-form :model="repairRoadForm" label-width="140px">
          <el-form-item label="路面宽度" required>
            <el-input
              v-model="repairRoadForm.roadWidth"
              placeholder="请输入"
              style="width: 200px"
            >
              <template #append>m</template>
            </el-input>
          </el-form-item>
        </el-form>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, watch, onMounted, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import { Close } from '@element-plus/icons-vue'
import OmniUploader from '@/components/upload/Upload.vue'
import * as api from '@/api/modules/project'
import { parseKml, parseKmz, parseXlsx } from '@/utils/fileParser'
import { useRoute, useRouter } from 'vue-router'


const props = defineProps({
  projectId: { type: [String, Number], default: '' }
})

// 上传状态标记
const isUploading = ref(false)
const isDirty = ref(false)
const isEdit = ref(false)         // true = 已有数据，save 时走 updateRoadProject
const roadDetailId = ref(null)    // getRoadDetail 返回的顶层 id，update 时作为 id 字段传入
const roadTypeIdMap = {}          // { roadTypeCode(数字) -> roadType.id }，update 时每条 roadType 带上

const userName = sessionStorage.getItem('userName')
const route = useRoute()
const router = useRouter()

// ─── 道路类型映射（后端枚举）────────────────────────────────
const ROAD_TYPE_MAP = {
  '新建场内道路': 1,
  '新建进站道路': 2,
  '改扩建道路':   3,
  '检修道路':     4,
}

// ─── 道路类型反查映射（数字 → 中文）────────────────────────
const ROAD_TYPE_REVERSE_MAP = Object.fromEntries(
  Object.entries(ROAD_TYPE_MAP).map(([k, v]) => [v, k])
)

// ─── 施工工序 code 映射（后端枚举）─────────────────────────
const PROCESS_CODE_MAP = {
  '土石方': 1,
  '换填':   2,
  '垫层':   3,
  '基层':   4,
  '面层':   5,
  '挡墙':   6,
  '边沟':   7,
}

// ─── 施工工序 code 反查映射（数字 → 中文）──────────────────
const PROCESS_CODE_REVERSE_MAP = Object.fromEntries(
  Object.entries(PROCESS_CODE_MAP).map(([k, v]) => [v, k])
)

// ─── 选项 ────────────────────────────────────────────────────
const roadTypeOptions = ['新建场内道路', '新建进站道路', '改扩建道路', '检修道路']
const mainRoadTypes   = ['新建场内道路', '新建进站道路', '改扩建道路']

const processOptions = [
  { key: '土石方', needThickness: false },
  { key: '换填',   needThickness: false },
  { key: '垫层',   needThickness: true  },
  { key: '基层',   needThickness: true  },
  { key: '面层',   needThickness: true  },
  { key: '挡墙',   needThickness: false },
  { key: '边沟',   needThickness: false },
]

// ─── 表单 ref ────────────────────────────────────────────────
const keyDataFormRef = ref(null)

const keyDataForm = reactive({ roadTypeChecked: [] })

const roadTypeRules = [
  {
    type: 'array',
    required: true,
    min: 1,
    message: '请至少选择一种道路类型',
    trigger: 'change',
  },
]

// ─── 施工图纸（最多5个，多文件模式由 OmniUploader 内部管理）──
const constructionFiles = ref([])

// ─── 各路段表单数据（仅用户输入，参与 watch）──────────────────
const createRoadForm = () => ({
  roadWidth:       '',
  baseWidth:       '',
  processes:       [],
  centerLineModel: null,
  elevationModel:  null,
  earthworkModel:  null,
})

const mainRoadForms = reactive({
  新建场内道路: createRoadForm(),
  新建进站道路: createRoadForm(),
  改扩建道路:   createRoadForm(),
})

// ─── 服务端返回数据（普通对象，不参与响应式，不触发 watch）────
const createRoadFileDto = () => ({
  centerLineDto:    null,
  elevationDto:     null,
  earthworkDto:     null,
  parsedCenterLine: null,
  parsedElevation:  null,
  parsedEarthwork:  null,
})

const roadFileDtos = {
  新建场内道路: createRoadFileDto(),
  新建进站道路: createRoadFileDto(),
  改扩建道路:   createRoadFileDto(),
}

const repairRoadForm = reactive({ roadWidth: '' })

// ─── 数据回显 ─────────────────────────────────────────────────
const getRoadInfo = async () => {
  try {
    const res = await api.getRoadDetail(route.query.projectId)
    const data = res?.data
    if (!data) return

    // 有数据，标记为编辑模式，save 时走 updateRoadProject
    isEdit.value = true
    // 保存顶层 id，update 时替换 projectId
    roadDetailId.value = data.id

    // 1. 施工图纸
    if (data.constructionFiles?.length) {
      constructionFiles.value = data.constructionFiles.map(f => ({
        fileName:         f.fileName,
        filePath:         f.filePath,
        fileSuffix:       f.fileSuffix,
        fileBusinessType: f.fileBusinessType,
      }))
    }

    // 2. 道路类型 + 各路段数据
    if (data.roadTypes?.length) {
      keyDataForm.roadTypeChecked = data.roadTypes
        .map(rt => ROAD_TYPE_REVERSE_MAP[rt.roadType])
        .filter(Boolean)

      for (const rt of data.roadTypes) {
        const typeName = ROAD_TYPE_REVERSE_MAP[rt.roadType]
        if (!typeName) continue

        // 保存每条 roadType 的 id，update 时逐条带上
        if (rt.id != null) {
          roadTypeIdMap[rt.roadType] = rt.id
        }

        // 检修道路：只有路面宽度
        if (rt.roadType === 4) {
          repairRoadForm.roadWidth = String(rt.maintenanceRoadWidth ?? '')
          continue
        }

        // 主路段（新建场内 / 新建进站 / 改扩建）
        const form = mainRoadForms[typeName]
        const dto  = roadFileDtos[typeName]
        if (!form) continue

        form.roadWidth = String(rt.roadWidth ?? '')
        form.baseWidth = String(rt.baseWidth ?? '')

        // 施工工序
        if (rt.constructionSequence?.length) {
          form.processes = rt.constructionSequence.map(seq => {
            const key = seq.step || PROCESS_CODE_REVERSE_MAP[seq.roadProcessCode] || ''
            const opt = processOptions.find(p => p.key === key)
            return {
              key,
              needThickness: opt?.needThickness ?? false,
              thickness:     seq.thickness != null ? String(seq.thickness) : '',
            }
          })
        }

        // 文件回显：给 OmniUploader 的 v-model 赋值（用于显示已上传文件名）
        // 同时写入 roadFileDtos（用于提交时构建 DTO）
        if (rt.roadFiles?.length) {
          const centerFile = rt.roadFiles.find(f => f.fileBusinessType === '道路中心线')
          const elevFile   = rt.roadFiles.find(f => f.fileBusinessType === '路面纵断高程海拔')
          const earthFile  = rt.roadFiles.find(f => f.fileBusinessType === '土石方量')

          if (centerFile) {
            form.centerLineModel = { ...centerFile }
            dto.centerLineDto    = { ...centerFile }
          }
          if (elevFile) {
            form.elevationModel = { ...elevFile }
            dto.elevationDto    = { ...elevFile }
          }
          if (earthFile) {
            form.earthworkModel = { ...earthFile }
            dto.earthworkDto    = { ...earthFile }
          }
        }

        // 解析数据回填（写入普通对象 roadFileDtos，不触发 watch）
        if (rt.roadCenterLine) {
          dto.parsedCenterLine = rt.roadCenterLine
        }
        if (rt.verticalElevationStr?.length) {
          dto.parsedElevation = rt.verticalElevationStr
        }
        if (rt.earthworkVolumeStr?.length) {
          dto.parsedEarthwork = rt.earthworkVolumeStr
        }
      }
    }

    // 3. 回显完成后重置脏标记，避免触发父组件 save
    await nextTick()
    isDirty.value = false
  } catch (err) {
    console.log(err)
  }
}

// ─── 文件上传回调 ─────────────────────────────────────────────
const _lastEarthworkFile = {}
const _parsingEarthwork  = {}

const _handleEarthworkParse = async (roadType, file) => {
  if (_lastEarthworkFile[roadType] === file || _parsingEarthwork[roadType]) return
  _lastEarthworkFile[roadType] = file
  _parsingEarthwork[roadType]  = true
  try {
    const formData = new FormData()
    formData.append('file', file)
    const res = await api.checkStoneXls(formData)
    roadFileDtos[roadType].parsedEarthwork = res?.data || []
  } catch (err) {
    ElMessage.error('解析土石方量文件失败，请检查文件格式')
    roadFileDtos[roadType].parsedEarthwork = []
  } finally {
    _parsingEarthwork[roadType] = false
  }
}

const _parseCenterLine = async (roadType, file) => {
  const ext = file.name.split('.').pop().toLowerCase()
  try {
    let parsed = null
    if (ext === 'kml')      parsed = await parseKml(file)
    else if (ext === 'kmz') parsed = await parseKmz(file)
    roadFileDtos[roadType].parsedCenterLine = parsed ? JSON.stringify(parsed.features) : null
  } catch (err) {
    ElMessage.warning(`道路中心线解析失败：${err.message}`)
    roadFileDtos[roadType].parsedCenterLine = null
  }
}

const _toElevationDto = (points) =>
  points.map((p) => ({
    roadName:        p.name,
    stakeNumber:     '',
    designElevation: p.coordinates.alt,
    xcoordinate:     p.coordinates.lng,
    ycoordinate:     p.coordinates.lat,
  }))

const _parseElevation = async (roadType, file) => {
  const ext = file.name.split('.').pop().toLowerCase()
  try {
    let elevationList = null

    if (ext === 'kml') {
      const parsed = await parseKml(file)
      elevationList = _toElevationDto(parsed.points)
    } else if (ext === 'kmz') {
      const parsed = await parseKmz(file)
      elevationList = _toElevationDto(parsed.points)
    } else if (ext === 'xlsx') {
      const parsed = await parseXlsx(file)
      elevationList = parsed.rows
      console.log(`【${roadType}】XLSX 纵断高程原始列:`, parsed.headers)
    }

    roadFileDtos[roadType].parsedElevation = elevationList
    console.log(`【${roadType}】纵断高程 DTO (${elevationList?.length ?? 0} 条):`, elevationList?.[0])
  } catch (err) {
    ElMessage.warning(`纵断高程解析失败：${err.message}`)
    roadFileDtos[roadType].parsedElevation = null
  }
}

const roadHandlers = Object.fromEntries(
  mainRoadTypes.map((type) => [
    type,
    {
      centerLineSuccess: (dto, file) => {
        roadFileDtos[type].centerLineDto = dto
        if (file) _parseCenterLine(type, file)
      },
      elevationSuccess: (dto, file) => {
        roadFileDtos[type].elevationDto = dto
        if (file) _parseElevation(type, file)
      },
      earthworkSuccess: (dto, file) => {
        roadFileDtos[type].earthworkDto = dto
        _handleEarthworkParse(type, file)
      },
      centerLineRemove: () => {
        roadFileDtos[type].centerLineDto    = null
        roadFileDtos[type].parsedCenterLine = null
      },
      elevationRemove: () => {
        roadFileDtos[type].elevationDto    = null
        roadFileDtos[type].parsedElevation = null
      },
      earthworkRemove: () => {
        roadFileDtos[type].earthworkDto    = null
        roadFileDtos[type].parsedEarthwork = null
        delete _lastEarthworkFile[type]
      },
    },
  ])
)

const handleUploadError = (err) => {
  ElMessage.error(`上传失败：${err?.message || '请稍后重试'}`)
}

// ─── 工序 ─────────────────────────────────────────────────────
const isProcessSelected = (type, key) =>
  mainRoadForms[type].processes.some((p) => p.key === key)

const addProcess = (type, proc) => {
  if (isProcessSelected(type, proc.key)) return
  mainRoadForms[type].processes.push({
    key:           proc.key,
    needThickness: proc.needThickness,
    thickness:     '',
  })
}

const removeProcess = (type, index) => {
  mainRoadForms[type].processes.splice(index, 1)
}

// ─── 模板下载 ─────────────────────────────────────────────────
const handleDownloadTemplate = (type) => {
  ElMessage.info(`下载 ${type} 数据模板`)
}

// ─── 脏标记 ──────────────────────────────────────────────────
watch([keyDataForm, mainRoadForms, repairRoadForm, constructionFiles], () => {
  isDirty.value = true
}, { deep: true })

// ─── DTO 构建工具 ─────────────────────────────────────────────
const toCommonFileDTO = (dto, bizType) => ({
  fileBusinessType: bizType,
  fileName:   dto.fileName || dto.name || '',
  filePath:   dto.filePath || dto.objectKey || '',
  fileSuffix: dto.fileSuffix || '',
})

// ─── 保存 ─────────────────────────────────────────────────────
const save = async () => {
  // 1. 道路类型必选
  if (keyDataForm.roadTypeChecked.length === 0) {
    ElMessage.error('请至少选择一种道路类型')
    return false
  }

  // 2. 校验各主路段必填字段
  for (const type of mainRoadTypes) {
    if (!keyDataForm.roadTypeChecked.includes(type)) continue
    const form = mainRoadForms[type]
    const dto  = roadFileDtos[type]
    if (!form.roadWidth)             { ElMessage.error(`请填写【${type}】的路面宽度`);     return false }
    if (!form.baseWidth)             { ElMessage.error(`请填写【${type}】的路基宽度`);     return false }
    if (!dto.centerLineDto)          { ElMessage.error(`请上传【${type}】的道路中心线`);   return false }
    if (!dto.earthworkDto)           { ElMessage.error(`请上传【${type}】的土石方量文件`); return false }
    if (form.processes.length === 0) { ElMessage.error(`请选择【${type}】的施工工序`);     return false }
  }

  // 3. 检修道路路面宽度
  if (
    keyDataForm.roadTypeChecked.includes('检修道路') &&
    !repairRoadForm.roadWidth
  ) {
    ElMessage.error('请填写【检修道路】的路面宽度')
    return false
  }

  // ─── 组装接口 DTO ──────────────────────────────────────────

  const constructionFilesPayload = constructionFiles.value
    .filter(Boolean)
    .map((f) => toCommonFileDTO(f, '施工图纸'))

  const roadTypes = keyDataForm.roadTypeChecked.map((type) => {
    const roadTypeCode = ROAD_TYPE_MAP[type]

    if (type === '检修道路') {
      const item = {
        roadType:             roadTypeCode,
        maintenanceRoadWidth: Number(repairRoadForm.roadWidth) || undefined,
      }
      // update 时带上该条的 id
      if (isEdit.value && roadTypeIdMap[roadTypeCode] != null) {
        item.id = roadTypeIdMap[roadTypeCode]
      }
      return item
    }

    const form = mainRoadForms[type]
    const dto  = roadFileDtos[type]

    const roadFiles = [
      dto.centerLineDto && toCommonFileDTO(dto.centerLineDto, '道路中心线'),
      dto.elevationDto  && toCommonFileDTO(dto.elevationDto,  '路面纵断高程海拔'),
      dto.earthworkDto  && toCommonFileDTO(dto.earthworkDto,  '土石方量'),
    ].filter(Boolean)

    const constructionSequence = form.processes.map((p) => ({
      step:            p.key,
      roadProcessCode: PROCESS_CODE_MAP[p.key],
      thickness:       p.needThickness ? (Number(p.thickness) || null) : null,
    }))

    const item = {
      roadType:             roadTypeCode,
      roadWidth:            Number(form.roadWidth) || undefined,
      baseWidth:            Number(form.baseWidth) || undefined,
      roadCenterLine:       dto.parsedCenterLine   || undefined,
      roadFiles,
      constructionSequence,
      verticalElevationStr: dto.parsedElevation?.length ? dto.parsedElevation : undefined,
      earthworkVolumeStr:   dto.parsedEarthwork          || undefined,
    }
    // update 时带上该条的 id
    if (isEdit.value && roadTypeIdMap[roadTypeCode] != null) {
      item.id = roadTypeIdMap[roadTypeCode]
    }
    return item
  })

  // create 用 projectId，update 用 id（顶层记录 id）
  const payload = isEdit.value
    ? { id: roadDetailId.value, constructionFiles: constructionFilesPayload, roadTypes }
    : { projectId: Number(props.projectId), constructionFiles: constructionFilesPayload, roadTypes }

  try {
    if (isEdit.value) {
      await api.updateRoadProject(payload)
    } else {
      await api.createRoadProject(payload)
    }
    isEdit.value = true   // 首次创建成功后，后续保存走 update
    ElMessage.success('道路数据保存成功')
    isDirty.value = false
    return true
  } catch (err) {
    ElMessage.error('保存失败，请稍后重试')
    return false
  }
}

const reset = () => {
  isDirty.value = false
}

onMounted(async () => {
  await getRoadInfo()
})

defineExpose({ isDirty, save, reset, isUploading })
</script>

<style scoped>
.section-block {
  margin-bottom: 20px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 14px;
}

.title-bar {
  display: inline-block;
  width: 3px;
  height: 16px;
  border-radius: 2px;
  background: #303133;
}

.upload-hint {
  margin-top: 6px;
  font-size: 12px;
  color: #909399;
  line-height: 18px;
}

.download-link {
  color: #409eff;
  cursor: pointer;
}

.download-link:hover {
  color: #66b1ff;
}

.road-sub-form {
  margin: 10px 0;
  padding: 16px;
  background: #f5f7fa;
  border-radius: 6px;
}

.road-sub-title {
  font-size: 14px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 14px;
}

.width-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.width-row :deep(.el-form-item) {
  margin-bottom: 18px;
}

.process-section {
  width: 100%;
}

.process-btn-row {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  margin-bottom: 8px;
}

.process-btn {
  padding: 4px 12px;
  border: 1px solid #d9d9d9;
  border-radius: 4px;
  background: #ffffff;
  color: #303133;
  font-size: 13px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s;
}

.process-btn:hover:not(.disabled) {
  border-color: #409eff;
  color: #409eff;
}

.process-btn.disabled {
  background: #f5f5f5;
  color: #c0c4cc;
  border-color: #e4e7ed;
  cursor: not-allowed;
}

.process-hint {
  font-size: 12px;
  color: #909399;
  line-height: 18px;
  margin-bottom: 10px;
}

.process-sequence {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  padding: 10px;
  background: #ffffff;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  min-height: 40px;
}

.process-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: #303133;
}

.remove-process {
  cursor: pointer;
  color: #c0c4cc;
  font-size: 12px;
  transition: color 0.2s;
}

.remove-process:hover {
  color: #f56c6c;
}

.arrow {
  color: #909399;
  font-size: 13px;
  padding: 0 2px;
}
</style>